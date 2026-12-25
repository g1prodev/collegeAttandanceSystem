"use client";
import React, { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import OAuthButton from "../component/OAuthButton";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { loginUser } from "../action/auth/loginUser";

const Login = () => {
  const params = useSearchParams();
  const [loginError, setLoginError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();
  const onSubmit = async (data) => {
    setLoginError(""); // Clear previous error messages
    const result = await loginUser(data);
    if (!result.success) {
      setLoginError(result.error);
    }
  };
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="minimal-card p-6 sm:p-8 space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
              Sign in to your account
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Please enter your credentials below
            </p>
          </div>
          {params.get("session") === "expired" && (
            <p role="status" className="text-sm text-amber-800">
              Your session has expired. Please sign in again.
            </p>
          )}
          {loginError && (
            <p className="text-xs font-medium text-red-500">{loginError}</p>
          )}
          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                className="w-full px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                {...register("email", {
                  required: { value: true, message: "Email is required" },
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: "Invalid email address",
                  },
                })}
                placeholder="Enter your email"
              />
              {errors.email && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                className="w-full px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                {...register("password", {
                  required: { value: true, message: "Password is required" },
                  minLength: {
                    value: 6,
                    message: "Password must be at least 6 characters",
                  },
                })}
                placeholder="Enter your password"
              />
              {errors.password && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className={
                  "w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-lg shadow-sm transition text-sm" +
                  (isSubmitting ? " opacity-50 cursor-not-allowed" : "")
                }
              >
                Login
              </button>
            </div>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-gray-400 font-medium">
                Or continue with
              </span>
            </div>
          </div>

          <OAuthButton />

          <div className="text-center pt-2 border-t border-gray-100">
            <p className="text-xs text-gray-600">
              Don&apos;t have an account?{" "}
              <Link
                href="/signUp"
                className="font-semibold text-blue-600 hover:text-blue-500 hover:underline"
              >
                Sign up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <Login />
    </Suspense>
  );
}
