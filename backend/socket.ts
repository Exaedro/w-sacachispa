import { Server as SocketIOServer } from "socket.io"
import type { Server as HTTPServer } from "http"

let io: SocketIOServer | null = null

export function initSocket(server: HTTPServer) {
  io = new SocketIOServer(server, {
    cors: {
      origin: process.env.FRONTEND_ORIGIN?.split(",") ?? true,
      credentials: true,
    }
  })
  
  io.on("connection", (socket) => {
    socket.on("join-room", (roomId: string) => {
      socket.join(roomId)
    })
    socket.on("leave-room", (roomId: string) => {
      socket.leave(roomId)
    })
  })
  
  return io
}

export function getIO() {
  if (!io) {
    throw new Error("Socket.io not initialized")
  }
  return io
}
