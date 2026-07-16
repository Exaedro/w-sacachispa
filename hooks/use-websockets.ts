"use client"

import { useEffect, useState } from "react"
import { io, Socket } from "socket.io-client"

// Determine base URL, same as api-client does
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "http://localhost:4000"

export function useWebsockets(roomId?: string) {
  const [socket, setSocket] = useState<Socket | null>(null)

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_ENABLE_WEBSOCKETS === "false") {
      return
    }

    const socketInstance = io(SOCKET_URL, {
      withCredentials: true
    })

    socketInstance.on("connect", () => {
      console.log("[socket] Connected", socketInstance.id)
      if (roomId) {
        socketInstance.emit("join-room", roomId)
      }
    })

    setSocket(socketInstance)

    return () => {
      if (roomId) {
        socketInstance.emit("leave-room", roomId)
      }
      socketInstance.disconnect()
    }
  }, [roomId])

  return socket
}
