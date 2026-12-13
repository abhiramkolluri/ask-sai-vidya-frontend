import React, { useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { Link } from "react-router-dom";
import { Button, Input } from "@material-tailwind/react";
import { VscEye, VscEyeClosed } from "react-icons/vsc";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  FieldError,
  FormFlashMessages,
  registerSchema,
} from "../../helpers/authHelpers";
import Chat from "../../images/chat.jpg";
import { useAuth } from "../../contexts/AuthContext";

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

export default function Signup({ callback = () => { }, inModal = true }) {
  const [inputTypes, setInputTypes] = useState({
    password: "password",
    confirmPassword: "password",
  });
  const {
    register,
    registering,
    error: authError,
    success: authSuccess,
    user,
  } = useAuth();

  // Close modal when user gets logged in after registration
  React.useEffect(() => {
    if (user && inModal) {
      setTimeout(() => {
        callback();
      }, 2000); // Give user time to see success message
    }
  }, [user, inModal, callback]);

  const {
    register: formRegister,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      first_name: "",
      last_name: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    resolver: zodResolver(registerSchema),
  });

  const toggleInputTypes = (type) => {
    setInputTypes({
      ...inputTypes,
      [type]: inputTypes[type] === "password" ? "text" : "password",
    });
  };

  const InputPasswordIcon = ({ type }) => {
    const onClick = () => toggleInputTypes(type);
    return inputTypes[type] === "password" ? (
      <VscEye size={18} onClick={onClick} />
    ) : (
      <VscEyeClosed size={18} onClick={onClick} />
    );
  };

  const handleSignup = (data) => {
    try {
      register(data);
    } catch (error) {
      // Handle error silently
    }
  };

  const handleGoogleSignup = () => {
    // Redirect to backend Google OAuth endpoint (same as login)
    window.location.href = `${API_BASE_URL}/auth/google/authorize`;
  };

  return (
    <div className="w-full max-w-[400px] bg-white rounded overflow-hidden text-[15px] flex flex-col gap-2 justify-between text-gray-600">
      {inModal ? (
        <div>
          <img src={Chat} className="w-full h-auto max-h-[140px] object-cover" alt="" />
        </div>
      ) : (
        <></>
      )}

      <div className="bg-white z-10 py-6 sm:py-8 px-4 sm:px-4">
        <div className=" flex flex-col gap-4">
          <form
            className="flex flex-col gap-4 "
            // ref={formRef}
            onSubmit={handleSubmit(handleSignup)}>
            {inModal ? (
              <>
                <h1 className="font-bold text-center my-4">
                  Sign in to continue and save your conversation
                </h1>
              </>
            ) : (
              <></>
            )}

            <FormFlashMessages
              errors={errors}
              authSuccess={authSuccess}
              authError={authError}
            />

            <Input
              label="First name"
              {...formRegister("first_name")}
              error={!!errors.first_name}
              disabled={registering}
            />
            <FieldError errorField={errors.first_name} />

            <Input
              label="Last name"
              {...formRegister("last_name")}
              error={!!errors.last_name}
              disabled={registering}
            />
            <FieldError errorField={errors.last_name} />

            <Input
              label="Username (for study group invites)"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              {...formRegister("username")}
              error={!!errors.username}
              disabled={registering}
            />
            <FieldError errorField={errors.username} />

            <Input
              label="Email"
              name="email"
              {...formRegister("email")}
              error={!!errors.email}
              disabled={registering}
            />
            <FieldError errorField={errors.email} />

            <Input
              label="Password"
              name="password"
              type={inputTypes.password}
              icon={<InputPasswordIcon type="password" />}
              {...formRegister("password")}
              error={!!errors.password}
              disabled={registering}
            />
            <FieldError errorField={errors.password} />
            <Input
              label="Confirm Password"
              name="confirmPassword"
              type={inputTypes.confirmPassword}
              icon={<InputPasswordIcon type="confirmPassword" />}
              {...formRegister("confirmPassword")}
              error={!!errors.confirmPassword}
              disabled={registering}
            />
            <FieldError errorField={errors.confirmPassword} />
            <Button
              className="bg-primary"
              type="submit"
              loading={registering}
              disabled={registering || authSuccess}>
              Sign up
            </Button>
          </form>

          <h1 className="text-center font-thin">
            Already have a account?{" "}
            {!inModal ? (
              <>
                <Link to="/signin">
                  <span className=" text-primary cursor-pointer">Sign In</span>
                </Link>
              </>
            ) : (
              <>
                <span
                  className=" text-primary cursor-pointer"
                  onClick={callback}>
                  Sign In
                </span>
              </>
            )}{" "}
          </h1>

          <div className="border-t mt-2 border-gray-300 flex justify-center items-center">
            <div className="bg-white relative -top-[20px] p-2 text-gray-300">
              or
            </div>
          </div>

          <button
            className="-mt-4 w-full h-[40px] border border-gray-300 flex justify-between px-2 items-center rounded hover:bg-gray-50"
            onClick={handleGoogleSignup}
            type="button"
          >
            Continue with Google
            <span>
              <FcGoogle size={18} />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
