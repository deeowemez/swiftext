import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Header from "../components/Homepage/Header";
import Headline from "../components/Homepage/Headline";
import Features from "../components/Homepage/Features";
import Pricing from "../components/Homepage/Pricing";
import Footline from "../components/Homepage/Footline";
import Footer from "../components/Homepage/Footer";
import { useAuthDialog } from "../auth/useAuthDialog";

interface RedirectState {
  login?: boolean;
  from?: string;
}

const HomePage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state ?? {}) as RedirectState;

  // Sent here by the route guard: open the login dialog, then go back to the page
  // the visitor wanted.
  const dialog = useAuthDialog(() => {
    if (state.from) navigate(state.from, { replace: true });
  });
  const { open } = dialog;

  useEffect(() => {
    if (state.login) open("login");
  }, [state.login, open]);

  return (
    <div className="m-0 w-full overflow-x-hidden p-0">
      <Header onLoginClick={() => open("login")} onSignUpClick={() => open("createAccount")} />
      <main>
        <Headline />
        <Features />
        <Pricing />
        <Footline onSignUpClick={() => open("createAccount")} />
      </main>
      <Footer />
      {dialog.element}
    </div>
  );
};

export default HomePage;
