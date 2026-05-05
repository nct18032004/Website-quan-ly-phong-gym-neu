import type { Request, Response } from "express";
import { chatService } from "../services/chat.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const chatController = {
  send: asyncHandler(async (req: Request, res: Response) => {
    const { message, history } = req.body as {
      message: string;
      history?: { role: "user" | "model"; text: string }[];
    };
    const data = await chatService.reply(message, history ?? []);
    res.json(ApiResponse.success(data));
  }),
};
