import { useForgotPasswordMutation } from "@/src/api/auth.api";
import AppButton from "@/src/components/ui/AppButton";
import AppIcon from "@/src/components/ui/AppIcon";
import AppInput from "@/src/components/ui/AppInput";
import { router } from "expo-router";
import { useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const { mutate: requestReset, isPending } = useForgotPasswordMutation();

  const handleSubmit = () => {
    Keyboard.dismiss();
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Email is required");
      return;
    }
    if (!isEmail(trimmed)) {
      setError("Enter a valid email address");
      return;
    }
    setError(null);
    requestReset(
      { email: trimmed },
      {
        onSuccess: () => setSubmittedEmail(trimmed),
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
          {submittedEmail ? (
            <View className="items-center gap-4">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <AppIcon name="mail-outline" size={28} color="#453956" />
              </View>
              <Text className="text-2xl font-bold text-gray-900 text-center">
                Check your email
              </Text>
              <Text className="text-sm text-gray-500 text-center leading-5">
                If an account exists for {submittedEmail}, we sent a reset
                link. It expires in 1 hour.
              </Text>
              <Text className="text-xs text-gray-400 text-center">
                Didn’t get it? Check spam, or try again with the same email.
              </Text>
              <AppButton
                variant="outline"
                onPress={() => {
                  setSubmittedEmail(null);
                  setEmail("");
                }}
              >
                Try another email
              </AppButton>
              <AppButton onPress={() => router.replace("/(public)/login")}>
                Back to log in
              </AppButton>
            </View>
          ) : (
            <>
              <Text className="text-sm font-medium text-gray-500 text-center">
                Reset access
              </Text>
              <Text className="text-2xl font-bold text-gray-900 text-center">
                Forgot password
              </Text>
              <Text className="text-sm text-gray-500 text-center">
                Enter your account email and we’ll send a link to choose a new
                password.
              </Text>
              <AppInput
                label="Email"
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  if (error) setError(null);
                }}
                placeholder="user@example.com"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                error={error ?? undefined}
                size="md"
              />
              <AppButton onPress={handleSubmit} loading={isPending}>
                Send reset link
              </AppButton>
              <AppButton
                variant="ghost"
                onPress={() => router.back()}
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
