import { useEffect, useRef, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";

export function useGoogleAuthEnabled() {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
}

export function GoogleSignInButton({ onSuccess, onError, disabled }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const containerRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const update = () => {
      const next = Math.min(400, Math.floor(el.getBoundingClientRect().width));
      setWidth(next > 0 ? next : 0);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  if (!clientId) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="w-full min-w-0 max-w-full overflow-hidden"
      style={{ pointerEvents: disabled ? "none" : undefined, opacity: disabled ? 0.6 : 1 }}
    >
      {width > 0 && (
        <GoogleLogin
          onSuccess={onSuccess}
          onError={() => onError?.("Google sign-in was cancelled or failed")}
          theme="outline"
          size="large"
          text="continue_with"
          shape="pill"
          width={width}
          locale="en"
          useOneTap={false}
        />
      )}
    </div>
  );
}
