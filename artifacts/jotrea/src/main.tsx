import { recoverSetup } from "./lib/setupStorage";
import { observeLaunch } from "./lib/milestones";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ThemeProvider } from "./components/ThemeProvider";
import "./index.css";
import { registerNativeNotificationRouting } from "./utils/notifications";

const ready = recoverSetup();
if (ready) {
  if (Capacitor.isNativePlatform()) observeLaunch();
  registerNativeNotificationRouting();
}

createRoot(document.getElementById("root")!).render(
  !ready ? <main className="min-h-dvh flex flex-col justify-center gap-4 p-8 text-center bg-background text-foreground">
    <h1 className="text-xl font-bold">Device storage unavailable</h1>
    <p role="alert">Allow local storage or free up space, then retry. Do not clear Jotrea data.</p>
    <button className="rounded-xl bg-primary p-4 text-primary-foreground" onClick={() => location.reload()}>Retry</button>
  </main> : <ThemeProvider>
    <App />
  </ThemeProvider>
);

if (Capacitor.isNativePlatform()) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      void SplashScreen.hide();
    });
  });
}
