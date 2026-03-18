import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import auth from "./auth.js";
import users from "./users.js";
import patios from "./patios.js";
import tasks from "./tasks.js";
import checklist from "./checklist.js";
import evidence from "./evidence.js";
import approvals from "./approvals.js";
import activity from "./activity.js";
import catalogo from "./catalogo.js";
import messages from "./messages.js";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", auth);
router.use("/users", users);
router.use("/patios", patios);
router.use("/tasks", tasks);
router.use("/patios/:patioId/checklist", checklist);
router.use("/evidence", evidence);
router.use("/approvals", approvals);
router.use("/activity", activity);
router.use("/catalogo", catalogo);
router.use("/messages", messages);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, "..", "..", "uploads");
router.use("/uploads", express.static(uploadsDir));

export default router;
