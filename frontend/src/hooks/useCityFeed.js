import { useEffect, useRef, useState } from "react";
import { WS_URL } from "../api";

export default function useCityFeed(onEvent) {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onEvent);

  useEffect(() => {
    handlerRef.current = onEvent;
  });

  useEffect(() => {
    let socket = null;
    let retryTimer = null;
    let pingTimer = null;
    let closedByUs = false;

    function connect() {
      socket = new WebSocket(WS_URL);

      socket.onopen = () => {
        setConnected(true);
        pingTimer = setInterval(() => {
          if (socket && socket.readyState === 1) {
            socket.send(JSON.stringify({ type: "ping" }));
          }
        }, 20000);
      };

      socket.onmessage = (message) => {
        try {
          const data = JSON.parse(message.data);
          if (handlerRef.current) handlerRef.current(data);
        } catch {
          // ignore non-JSON
        }
      };

      socket.onclose = () => {
        setConnected(false);
        clearInterval(pingTimer);
        if (!closedByUs) {
          retryTimer = setTimeout(connect, 2000);
        }
      };
    }

    connect();

    return () => {
      closedByUs = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      if (socket) socket.close();
    };
  }, []);

  return connected;
}
