import { useResetPasswordMutation } from "@/src/api/auth.api";
import AppButton from "@/src/components/ui/AppButton";
import AppIcon from "@/src/components/ui/AppIcon";
import PasswordInput from "@/src/components/ui/PasswordInput";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";

const PASSWORD_SPECIAL = "!@#$&*";

function routeParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim();
}

function passwordError(value: string): string | null {
  if (value.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(value)) return "Include at least one uppercase letter";
  if (!/[a-z]/.test(value)) return "Include at least one lowercase letter";
  if (!/[0-9]/.test(value)) return "Include at least one number";
  if (!/[!@#$&*]/.test(value)) {
    return `Include at least one special character (${PASSWORD_SPECIAL})`;
  }
  return null;
}

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = useMemo(() => routeParam(params.token), [params.token]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordFieldError, setPasswordFieldError] = useState<string | null>(
    null,
  );
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const { mutate: resetPassword, isPending } = useResetPasswordMutation();

  const handleSubmit = () => {
    Keyboard.dismiss();
    if (!token) return;
    const nextPasswordError = passwordError(newPassword);
    if (nextPasswordError) {
      setPasswordFieldError(nextPasswordError);
      return;
    }
    if (!confirmPassword) {
      setConfirmError("Please confirm the password");
      return;
    }
    if (newPassword !== confirmPassword) {
      setConfirmError("Passwords do not match");
      return;
    }
    setPasswordFieldError(null);
    setConfirmError(null);
    resetPassword(
      { token, newPassword },
      {
        onSuccess: () => {
          setDone(true);
          setNewPassword("");
          setConfirmPassword("");
        },
      },
    );
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-white">
      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: 32,
        }}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-1 justify-center gap-4">
          {!token ? (
            <View className="gap-4">
              <Text className="text-sm font-medium text-gray-500 text-center">
                Password reset
              </Text>
              <Text className="text-2xl font-bold text-gray-900 text-center">
                Invalid link
              </Text>
              <Text className="text-sm text-gray-500 text-center">
                This reset link is missing a token. Request a new email from
                the forgot password page.
              </Text>
              <AppButton
                onPress={() => router.replace("/(public)/forgot-password")}
              >
                Request a new link
              </AppButton>
              <AppButton
                variant="outline"
                onPress={() => router.replace("/(public)/login")}
              >
                Back to log in
              </AppButton>
            </View>
          ) : done ? (
            <View className="items-center gap-4">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <AppIcon
                  name="checkmark-circle-outline"
                  size={28}
                  color="#453956"
                />
              </View>
              <Text className="text-2xl font-bold text-gray-900 text-center">
                Password updated
              </Text>
              <Text className="text-sm text-gray-500 text-center">
                Your new password has been saved. You can log in with it now.
              </Text>
              <AppButton onPress={() => router.replace("/(public)/login")}>
                Log in
              </AppButton>
            </View>
          ) : (
            <>
              <Text className="text-sm font-medium text-gray-500 text-center">
                Password reset
              </Text>
              <Text className="text-2xl font-bold text-gray-900 text-center">
                Set new password
              </Text>
              <Text className="text-sm text-gray-500 text-center">
                Choose a new password with at least 8 characters, including
                uppercase, lowercase, a number, and one of {PASSWORD_SPECIAL}.
              </Text>
              <PasswordInput
                label="New password"
                value={newPassword}
                onChangeText={(value) => {
                  setNewPassword(value);
                  if (passwordFieldError) setPasswordFieldError(null);
                }}
                placeholder="New password"
                autoComplete="new-password"
                error={passwordFieldError ?? undefined}
                size="md"
              />
              <PasswordInput
                label="Confirm password"
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  if (confirmError) setConfirmError(null);
                }}
                placeholder="Re-enter password"
                autoComplete="new-password"
                error={confirmError ?? undefined}
                size="md"
              />
              <AppButton onPress={handleSubmit} loading={isPending}>
                Save new password
              </AppButton>
              <AppButton
                variant="ghost"
                onPress={() => router.replace("/(public)/login")}
              >
                Back to log in
              </AppButton>
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}
