import { Router } from "express";
import {
  createTask, deleteTask, getStats, getTasks, updateTask
} from "../controllers/taskController.js";
import { protect } from "../middleware/auth.js";

const router = Router();

router.use(protect);
router.get("/", getTasks);
router.get("/stats", getStats);
router.post("/", createTask);
router.put("/:id", updateTask);
router.delete("/:id", deleteTask);

export default router;