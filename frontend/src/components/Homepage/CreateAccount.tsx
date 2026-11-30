import { useState } from "react";
import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";
import { createUserWithEmailAndPassword } from "@firebase/auth";
import { auth } from "../../lib/firebase";
import { api, errorMessage, isStatus } from "../../lib/api";
import { authErrorMessage, signInWithGoogle } from "../../auth/authErrors";
import { useAuth } from "../../auth/AuthProvider";
import Modal from "../Modal";
import googleLogo from "../../assets/images/google-logo.svg";

const validationSchema = Yup.object({
  username: Yup.string()
    .min(3, "At least 3 characters")
    .max(30, "At most 30 characters")
    .matches(/^[A-Za-z0-9_.-]+$/, "Letters, numbers, dots, dashes and underscores only")
    .required("Username is required"),
  email: Yup.string().email("Invalid email address").required("Email is required"),
  password: Yup.string()
    .min(6, "Password must be at least 6 characters")
    .required("Password is required"),
});

interface CreateAccountProps {
  onClose: () => void;
  onSwitchToLogin: () => void;
  onSignedUp?: () => void;
}

const inputClass =
  "mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500";

const CreateAccount = ({ onClose, onSwitchToLogin, onSignedUp }: CreateAccountProps) => {
  const { setUser } = useAuth();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [error, setError] = useState("");

  const finish = () => {
    onSignedUp?.();
    onClose();
  };

  const handleSubmit = async (
    values: { username: string; email: string; password: string },
    helpers: { setFieldError: (field: string, message: string) => void },
  ) => {
    setError("");
    try {
      // If a previous attempt created the Firebase account but the username was
      // taken, the user is already signed in with this email: just retry the name.
      const current = auth.currentUser;
      if (!current || current.email?.toLowerCase() !== values.email.toLowerCase()) {
        await createUserWithEmailAndPassword(auth, values.email, values.password);
      }
    } catch (err) {
      setError(authErrorMessage(err));
      return;
    }

    try {
      setUser(await api.updateMe(values.username));
      finish();
    } catch (err) {
      if (isStatus(err, 409)) {
        helpers.setFieldError("username", "That username is taken. Pick another one.");
      } else {
        setError(
          errorMessage(
            err,
            "Your account was created, but saving your username failed. Try again.",
          ),
        );
      }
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

  return (
    <Modal title="Create an account" onClose={onClose}>
      <Formik
        initialValues={{ username: "", email: "", password: "" }}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting }) => (
          <Form noValidate>
            <div className="mb-4">
              <label htmlFor="username" className="block text-sm font-medium text-gray-700">
                Username
              </label>
              <Field
                type="text"
                id="username"
                name="username"
                autoComplete="username"
                className={inputClass}
              />
              <ErrorMessage name="username" component="div" className="text-xs text-red-500" />
            </div>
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
              <ErrorMessage name="email" component="div" className="text-xs text-red-500" />
            </div>
            <div className="mb-6">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <div className="flex gap-2">
                <Field
                  type={isPasswordVisible ? "text" : "password"}
                  id="password"
                  name="password"
                  autoComplete="new-password"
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
              <ErrorMessage name="password" component="div" className="text-xs text-red-500" />
            </div>
            {error && (
              <p role="alert" className="mb-3 text-sm text-red-600">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-md bg-[#FF903D] px-4 py-2 text-white transition hover:bg-[#FF8224] disabled:opacity-60"
            >
              {isSubmitting ? "Creating account…" : "Sign up"}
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
        Already have an account?{" "}
        <button type="button" className="text-[#FF903D] underline" onClick={onSwitchToLogin}>
          Log in
        </button>
      </p>
    </Modal>
  );
};

export default CreateAccount;
