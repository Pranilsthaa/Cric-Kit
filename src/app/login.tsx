import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { useAuth } from "@/providers/auth-provider";
import { LoginScreen } from "@/screens/auth/login-screen";

export default function Login() {
  const { session } = useAuth();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const signedIn = session.status === "signed-in";
  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      if (next === "invite") router.replace("/fantasy-invite");
      else if (next === "fantasy") router.replace("/home");
      else router.dismissTo("/");
    }, [signedIn, next]),
  );
  return signedIn ? null : <LoginScreen />;
}
