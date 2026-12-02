// Number of unread chat messages for the header badge, kept live over the socket.
import { useEffect, useState } from "react";
import { chatAPI } from "../services/api.js";
import { getSocket } from "../utility/socket.js";

export function useUnreadMessages(isLoggedIn) {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!isLoggedIn) return undefined;
    let active = true;
    const refresh = () =>
      chatAPI
        .listConversations()
        .then((res) => active && setUnread(res.data.unreadTotal || 0))
        .catch(() => {});

    refresh();
    const socket = getSocket();
    socket?.on("message", refresh);
    socket?.on("read", refresh);
    return () => {
      active = false;
      socket?.off("message", refresh);
      socket?.off("read", refresh);
    };
  }, [isLoggedIn]);

  return isLoggedIn ? unread : 0;
}
