import cookieParser from "cookie-parser";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import connectDB from "./db";

import "./models/comment.model"; // Register Comment first
import "./models/user.model";
import "./models/college.model";
import "./models/lostItem.modal"; // LostItem depends on Comment
import "./models/conversation.modal";

// Routes
import authRoutes from "./routes/auth.routes";
import collegeRoutes from "./routes/colleges.routes";
import usersRoute from "./routes/user.routes";
import commentRoutes from "./routes/comment.routes";
import lostItemRoutes from "./routes/lostItem.routes";
import zoneRoutes from "./routes/zone.routes";
import conversationRoutes from "./routes/conversation.routes";
import webhookRoutes from "./routes/webhook.routes";

const app = express();
app.use(express.json());

// Middleware
app.use(cookieParser());

app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:5173"],
    credentials: true,
  }),
);

// Logger middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(
    `📡 ${new Date().toLocaleTimeString()} - ${req.method} ${req.path}`,
  );
  next();
});

connectDB();

// Test API Route
app.get("/api/test", (req, res) => {
  res.json({ success: true, message: "Backend + MongoDB connected!" });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/colleges", collegeRoutes);
app.use("/api/users", usersRoute);
app.use("/api/lost-items", lostItemRoutes);
app.use("/api", commentRoutes);
app.use("/api/zones", zoneRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/webhooks", webhookRoutes);

// Test Route
app.get("/", (req: Request, res: Response) => {
  res.send("Server is running! Welcome to the Lost and Found backend.");
});

export default app;
