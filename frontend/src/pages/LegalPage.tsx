import Header from "../components/Homepage/Header";
import Footer from "../components/Homepage/Footer";
import { useAuthDialog } from "../auth/useAuthDialog";

const PRIVACY = (
  <>
    <p>
      Swiftext is a demo project. To use it you create an account with an email address (or Google)
      through Firebase Authentication.
    </p>
    <h2>What is stored</h2>
    <ul>
      <li>Your email address and username.</li>
      <li>The documents you upload, the highlights you make on them, and your colour profiles.</li>
    </ul>
    <h2>How it is used</h2>
    <p>
      Only to run the app for you. Nothing is sold or shared, and there are no analytics or
      advertising trackers.
    </p>
    <h2>Deleting your data</h2>
    <p>
      Deleting a file removes it and its highlights from the server. To delete your account, contact
      the maintainer through the project’s GitHub page.
    </p>
  </>
);

const TERMS = (
  <>
    <p>
      Swiftext is provided as is, without any warranty, as a demonstration project. It may be
      changed, reset or taken offline at any time.
    </p>
    <ul>
      <li>Only upload documents you have the right to use.</li>
      <li>Keep your own copies: don’t rely on Swiftext as the only place your files live.</li>
      <li>Don’t try to access other people’s data or disrupt the service.</li>
    </ul>
  </>
);

const LegalPage = ({ kind }: { kind: "privacy" | "terms" }) => {
  const dialog = useAuthDialog();
  return (
    <div className="flex min-h-screen w-full flex-col font-sserif">
      <Header
        onLoginClick={() => dialog.open("login")}
        onSignUpClick={() => dialog.open("createAccount")}
      />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 text-[#333] [&_h2]:mb-2 [&_h2]:mt-6 [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3">
        <h1 className="mb-6 text-3xl font-bold">
          {kind === "privacy" ? "Privacy" : "Terms of Service"}
        </h1>
        {kind === "privacy" ? PRIVACY : TERMS}
      </main>
      <Footer />
      {dialog.element}
    </div>
  );
};

export default LegalPage;
