import { Router } from "express";
const router = Router();

// DS робить GET /usersrc
router.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "Hello from server",
    timestamp: Date.now(),
  });
});

export default router;