import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, type TextInputInstance, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WallTile } from '@/components/art';
import { Highlighted, Wordmark } from '@/components/brand';
import { LightStatusBar } from '@/components/stage';
import { Banner, Button, Field, Row, Txt, useKeyboardSpace } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fonts, inks, radius, spacing, typography, useTheme } from '@/theme';

/** What there is to learn, as a wall of posters, with the greeting pasted over some of them. */
function Wall({ width, height }: { width: number; height?: number }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const phone = height === undefined;
  const columns = phone ? Math.max(4, Math.round(width / 110)) : Math.max(3, Math.round(width / 210));
  const size = Math.ceil(width / columns);
  const rows = phone ? 1 : Math.ceil(height / size);
  // The greeting stands on whole squares, so that it reads as a part of the wall.
  const across = phone ? columns : Math.min(columns, Math.max(3, Math.ceil(500 / size)));
  const down = phone ? 0 : Math.ceil(400 / size);
  const from = phone ? 1 : Math.max(1, Math.floor((rows - down) / 2));
  const big = Math.min(96, (across * size) / 6.2);
  const type = phone ? { fontSize: 46, lineHeight: 46, letterSpacing: -1.4 } : { fontSize: big, lineHeight: big, letterSpacing: -big * 0.03 };
  const greeting = (
    <View style={{ backgroundColor: inks.cobalt.base, padding: phone ? spacing.xl : 36, paddingBottom: phone ? spacing.xl + radius.xl : 36, justifyContent: 'space-between', gap: spacing.xl, flex: phone ? undefined : 1 }}>
      <Wordmark size={phone ? 34 : 44} onInk />
      <View accessible accessibilityRole="header" accessibilityLabel="Pick up where you left off">
        <Txt color="#FFFFFF" style={[{ fontFamily: fonts.display }, type]}>
          Pick up
        </Txt>
        <Txt color="#FFFFFF" style={[{ fontFamily: fonts.display }, type]}>
          where you
        </Txt>
        <Highlighted delay={900}>
          <Txt color={colors.onHighlight} style={[{ fontFamily: fonts.display }, type]}>
            left off
          </Txt>
        </Highlighted>
      </View>
    </View>
  );
  return (
    <View style={{ width, height, overflow: 'hidden', backgroundColor: inks.cobalt.deep, paddingTop: phone ? insets.top : 0 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: columns * size }} aria-hidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: columns * rows }, (_, i) => (
          <WallTile key={i} index={i} size={size} />
        ))}
      </View>
      {phone ? greeting : <View style={{ position: 'absolute', left: 0, top: from * size, width: across * size, height: down * size }}>{greeting}</View>}
    </View>
  );
}

export default function SignInScreen() {
  const { signIn } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardSpace();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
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

  const link = { color: colors.primary, fontFamily: fonts.strong, fontSize: 15 };
  const form = (
    <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', gap: spacing.lg }}>
      <Txt variant="title">Sign in</Txt>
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
      <Button title="Sign in" onPress={submit} loading={busy} size="lg" />
      <Link href={{ pathname: '/forgot-password', params: { email: email.trim() } }} style={[link, { textAlign: 'center' }]}>
        Forgot your password?
      </Link>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <Row style={{ justifyContent: 'center' }} gap={6} wrap>
        <Txt muted>New to Learnify?</Txt>
        <Link href="/sign-up" style={link}>
          Create an account
        </Link>
      </Row>
      <Link href="/contact" style={[typography.small, { color: colors.textMuted, textAlign: 'center' }]}>
        Need help? Write to us
      </Link>
    </View>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
        <LightStatusBar />
        <Wall width={Math.round(width * 0.56)} height={height} />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.xxl }} keyboardShouldPersistTaps="handled">
          {form}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <LightStatusBar />
        <Wall width={width} />
        <View
          style={{
            flex: 1,
            marginTop: -radius.xl,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            backgroundColor: colors.background,
            padding: spacing.xl,
            paddingBottom: insets.bottom + spacing.xl,
          }}
        >
          {form}
        </View>
      </ScrollView>
    </View>
  );
}
