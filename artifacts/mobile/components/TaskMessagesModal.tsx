import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { messagesApi, TaskMessage } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface Props {
  visible: boolean;
  onClose: () => void;
  taskId: string;
  taskNombre: string;
}

function timeLabel(ts: string): string {
  const d = new Date(ts);
  return d.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit" }) +
    " " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

export function TaskMessagesModal({ visible, onClose, taskId, taskNombre }: Props) {
  const C = Colors.light;
  const { user } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const listRef = useRef<FlatList<TaskMessage>>(null);

  const msgsQ = useQuery({
    queryKey: ["messages", taskId],
    queryFn: () => messagesApi.listForTask(taskId),
    enabled: visible,
    refetchInterval: visible ? 5000 : false,
  });

  const sendMut = useMutation({
    mutationFn: (content: string) => messagesApi.sendMessage(taskId, content),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["messages", taskId] });
      qc.invalidateQueries({ queryKey: ["admin-inbox"] });
      setText("");
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 200);
    },
  });

  useEffect(() => {
    if (visible && msgsQ.data?.length) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [visible, msgsQ.data?.length]);

  const handleSend = () => {
    const msg = text.trim();
    if (!msg || sendMut.isPending) return;
    sendMut.mutate(msg);
  };

  const msgs = msgsQ.data ?? [];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={estilos.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <Pressable style={estilos.backdrop} onPress={onClose} />
        <View style={[estilos.sheet, { backgroundColor: C.background }]}>
          {/* Header */}
          <View style={[estilos.header, { borderBottomColor: C.border }]}>
            <View style={estilos.headerLeft}>
              <Ionicons name="chatbubbles-outline" size={20} color={C.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[estilos.headerTitle, { color: C.text }]} numberOfLines={1}>
                  Mensajes
                </Text>
                <Text style={[estilos.headerSub, { color: C.textMuted }]} numberOfLines={1}>
                  {taskNombre}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={estilos.closeBtn}>
              <Ionicons name="close" size={22} color={C.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Messages list */}
          <View style={estilos.listContainer}>
            {msgsQ.isLoading ? (
              <ActivityIndicator color={C.accent} style={{ marginTop: 40 }} />
            ) : msgs.length === 0 ? (
              <View style={estilos.emptyBox}>
                <Ionicons name="chatbubble-ellipses-outline" size={40} color={C.border} />
                <Text style={[estilos.emptyText, { color: C.textMuted }]}>
                  Sin mensajes aún.{"\n"}Sé el primero en escribir.
                </Text>
              </View>
            ) : (
              <FlatList
                ref={listRef}
                data={msgs}
                keyExtractor={m => m.id}
                contentContainerStyle={{ paddingVertical: 12, paddingHorizontal: 16, gap: 10 }}
                onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
                renderItem={({ item }) => {
                  const isMine = item.senderId === user?.id;
                  const isAdmin = item.senderRole === "admin";
                  return (
                    <View style={[
                      estilos.bubble,
                      isMine ? estilos.bubbleMine : estilos.bubbleOther,
                    ]}>
                      {!isMine && (
                        <Text style={[estilos.bubbleSender, { color: isAdmin ? C.accent : C.info }]}>
                          {item.senderNombre} {isAdmin ? "· Admin" : "· Ejecución"}
                        </Text>
                      )}
                      <Text style={[estilos.bubbleText, { color: isMine ? "#FFF" : C.text }]}>
                        {item.content}
                      </Text>
                      <Text style={[estilos.bubbleTime, { color: isMine ? "rgba(255,255,255,0.65)" : C.textMuted }]}>
                        {timeLabel(item.createdAt)}
                      </Text>
                    </View>
                  );
                }}
              />
            )}
          </View>

          {/* Input */}
          <View style={[estilos.inputRow, { borderTopColor: C.border, backgroundColor: C.background }]}>
            <TextInput
              style={[estilos.input, { borderColor: C.border, backgroundColor: C.backgroundSecondary, color: C.text }]}
              placeholder="Escribe un mensaje..."
              placeholderTextColor={C.textMuted}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={500}
              returnKeyType="default"
            />
            <TouchableOpacity
              style={[
                estilos.sendBtn,
                { backgroundColor: text.trim() && !sendMut.isPending ? C.accent : C.border },
              ]}
              onPress={handleSend}
              disabled={!text.trim() || sendMut.isPending}
            >
              {sendMut.isPending
                ? <ActivityIndicator size="small" color="#fff" />
                : <Ionicons name="send" size={18} color="#fff" />
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    height: "80%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  headerTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  closeBtn: { padding: 4 },
  listContainer: { flex: 1 },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  bubble: {
    maxWidth: "80%",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  bubbleMine: {
    alignSelf: "flex-end",
    backgroundColor: "#0F1A2E",
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    alignSelf: "flex-start",
    backgroundColor: "#F1F3F5",
    borderBottomLeftRadius: 4,
  },
  bubbleSender: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  bubbleTime: { fontSize: 10, fontFamily: "Inter_400Regular", alignSelf: "flex-end" },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
