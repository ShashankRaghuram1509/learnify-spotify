import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner, Button, Field, Row, Txt, useKeyboardSpace } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { radius, spacing, useTheme } from '@/theme';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardSpace();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <LinearGradient
          colors={['#22B357', '#137A38']}
          style={{ paddingTop: insets.top + spacing.xxl, paddingBottom: spacing.xxl + spacing.xl, paddingHorizontal: spacing.xl }}
        >
          <View style={{ maxWidth: 440, width: '100%', alignSelf: 'center', gap: spacing.md }}>
            <Image source={require('../../assets/logo.png')} style={{ width: 56, height: 56 }} accessibilityLabel="Learnify" />
            <Txt variant="display" color="#FFFFFF">
              Learnify
            </Txt>
            <Txt color="rgba(255,255,255,0.9)">
              Courses, assignments, tests and certificates — on your phone, tablet or browser.
            </Txt>
          </View>
        </LinearGradient>
        <View
          style={{
            flex: 1,
            marginTop: -spacing.xl,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            backgroundColor: colors.background,
            padding: spacing.xl,
            paddingBottom: insets.bottom + spacing.xl,
          }}
        >
          <View style={{ maxWidth: 440, width: '100%', alignSelf: 'center', gap: spacing.lg }}>
            <Txt variant="title">Welcome back</Txt>
            {error ? <Banner tone="danger" icon="alert-circle" title={error} /> : null}
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              placeholder="you@example.com"
            />
            <Field
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              placeholder="Your password"
            />
            <Link
              href={{ pathname: '/forgot-password', params: { email: email.trim() } }}
              style={{ color: colors.primary, fontWeight: '600', fontSize: 14, alignSelf: 'flex-end' }}
            >
              Forgot your password?
            </Link>
            <Button title="Sign in" onPress={submit} loading={busy} size="lg" />
            <Row style={{ justifyContent: 'center' }} gap={6}>
              <Txt muted>New to Learnify?</Txt>
              <Link href="/sign-up" style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>
                Create an account
              </Link>
            </Row>
            <Link href="/contact" style={{ color: colors.textMuted, fontSize: 14, textAlign: 'center' }}>
              Need help? Write to us
            </Link>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
