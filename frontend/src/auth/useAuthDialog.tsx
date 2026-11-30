import { useState } from "react";
import Login from "../components/Homepage/Login";
import CreateAccount from "../components/Homepage/CreateAccount";

type DialogType = "login" | "createAccount" | null;

// The login and sign-up dialogs, which can switch to each other.
export const useAuthDialog = (onAuthenticated?: () => void) => {
  const [type, setType] = useState<DialogType>(null);
  const close = () => setType(null);

  const element =
    type === "login" ? (
      <Login
        onClose={close}
        onSwitchToSignUp={() => setType("createAccount")}
        onLoggedIn={onAuthenticated}
      />
    ) : type === "createAccount" ? (
      <CreateAccount
        onClose={close}
        onSwitchToLogin={() => setType("login")}
        onSignedUp={onAuthenticated}
      />
    ) : null;

  return { open: setType, element };
};
