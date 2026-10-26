import { useEffect, useRef } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";

// Top of the stack (last registered) handles Back first.
// A handler returns false to pass the press down; if nobody takes it, the app exits.
const handlers = [];
let listening = false;

function startListening() {
  if (listening || !Capacitor.isNativePlatform()) return;
  listening = true;
  App.addListener("backButton", () => {
    for (let i = handlers.length - 1; i >= 0; i--) {
      if (handlers[i]() !== false) return;
    }
    App.exitApp();
  });
}

export function useBackHandler(handler) {
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    startListening();
    const entry = () => latest.current();
    handlers.push(entry);
    return () => {
      const i = handlers.indexOf(entry);
      if (i >= 0) handlers.splice(i, 1);
    };
  }, []);
}