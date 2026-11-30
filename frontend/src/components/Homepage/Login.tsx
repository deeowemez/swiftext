import { useState } from "react";
import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "@firebase/auth";
import { auth } from "../../lib/firebase";
import { authErrorMessage, signInWithGoogle } from "../../auth/authErrors";
import Modal from "../Modal";
import googleLogo from "../../assets/images/google-logo.svg";

const validationSchema = Yup.object({
  email: Yup.string().email("Invalid email address").required("Email is required"),
  password: Yup.string().required("Password is required"),
});

interface LoginProps {
  onClose: () => void;
  onSwitchToSignUp: () => void;
  onLoggedIn?: () => void;
}

const inputClass =
  "mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500";

// Signing in only talks to Firebase; AuthProvider notices the new session and loads
// the user's record from the backend.
const Login = ({ onClose, onSwitchToSignUp, onLoggedIn }: LoginProps) => {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const finish = () => {
    onLoggedIn?.();
    onClose();
  };

  const handleSubmit = async (values: { email: string; password: string }) => {
    setError("");
    try {
      await signInWithEmailAndPassword(auth, values.email, values.password);
      finish();
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  const handleGoogle = async () => {
    setError("");
    try {
      await signInWithGoogle();
      finish();
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  const handleReset = async (email: string) => {
    setError("");
    setNotice("");
    if (!email || !Yup.string().email().isValidSync(email)) {
      setError("Enter your email address above first.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      // Same message whether or not the account exists, so this can't be used to
      // find out who has an account.
      setNotice(`If ${email} has an account, a reset link is on its way.`);
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <Modal title="Log in" onClose={onClose}>
      <Formik
        initialValues={{ email: "", password: "" }}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
      >
        {({ values, isSubmitting }) => (
          <Form noValidate>
            <div className="mb-4">
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Email
              </label>
              <Field
                type="email"
                id="email"
                name="email"
                autoComplete="email"
                className={inputClass}
              />
              <ErrorMessage name="email" component="div" className="text-sm text-red-500" />
            </div>
            <div className="mb-2">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <div className="flex gap-2">
                <Field
                  type={isPasswordVisible ? "text" : "password"}
                  id="password"
                  name="password"
                  autoComplete="current-password"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setIsPasswordVisible((v) => !v)}
                  className="px-2 text-sm text-gray-500"
                >
                  {isPasswordVisible ? "Hide" : "Show"}
                </button>
              </div>
              <ErrorMessage name="password" component="div" className="text-sm text-red-500" />
            </div>
            <p className="mb-4 text-right text-xs">
              <button
                type="button"
                className="text-[#3d50ff] underline"
                onClick={() => handleReset(values.email)}
              >
                Forgot password?
              </button>
            </p>
            {error && (
              <p role="alert" className="mb-3 text-sm text-red-600">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="mb-3 text-sm text-green-700">
                {notice}
              </p>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-md bg-[#FF903D] px-4 py-2 text-white transition hover:bg-[#FF8224] disabled:opacity-60"
            >
              {isSubmitting ? "Logging in…" : "Log in"}
            </button>
          </Form>
        )}
      </Formik>
      <p className="mt-4 text-center text-xs text-gray-600">or</p>
      <button
        type="button"
        onClick={handleGoogle}
        className="mx-auto mt-2 flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
      >
        <img src={googleLogo} alt="" className="w-5" />
        Continue with Google
      </button>
      <p className="mt-4 text-center text-xs text-gray-600">
        No account?{" "}
        <button type="button" className="text-[#FF903D] underline" onClick={onSwitchToSignUp}>
          Sign up
        </button>
      </p>
    </Modal>
  );
};

export default Login;
