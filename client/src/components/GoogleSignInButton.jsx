import { GoogleLogin } from "@react-oauth/google";

export function useGoogleAuthEnabled() {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
}

export function GoogleSignInButton({ onSuccess, onError, disabled }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  if (!clientId) {
    return null;
  }

  return (
    <div className="w-full [&>div]:!w-full [&_iframe]:!w-full">
      <GoogleLogin
        onSuccess={onSuccess}
        onError={() => onError?.("Google sign-in was cancelled or failed")}
        theme="outline"
        size="large"
        text="continue_with"
        shape="pill"
        width="400"
        locale="en"
        useOneTap={false}
      />
    </div>
  );
}
