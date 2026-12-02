// One shared Socket.IO connection per logged-in browser tab, used for live chat.
import { io } from "socket.io-client";
import { SERVER_BASE_URL } from "../services/api.js";

let socket = null;
let socketToken = null;

export function getSocket() {
  let token = null;
  try {
    token = localStorage.getItem("token");
  } catch {
    token = null;
  }
  if (!token) {
    closeSocket();
    return null;
  }
  // Reconnect if a different user logged in
  if (socket && socketToken !== token) closeSocket();
  if (!socket) {
    socketToken = token;
    socket = io(SERVER_BASE_URL, { auth: { token }, transports: ["websocket", "polling"] });
  }
  return socket;
}

export function closeSocket() {
  if (socket) socket.close();
  socket = null;
  socketToken = null;
}
