import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, type TextInputInstance, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Highlighted, RuledPaper, Wordmark } from '@/components/brand';
import { Book } from '@/components/course';
import { Banner, Button, Field, Row, Txt, useKeyboardSpace } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fonts, radius, spacing, typography, useTheme } from '@/theme';

/** The distance between two lines of the paper; the headline is written on them. */
const LINE = 48;

/** The first page of the exercise book: the headline stands on its lines, with the highlighter over the last one. */
function Paper({ wide }: { wide: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const line = wide ? 68 : LINE;
  const top = wide ? 0 : insets.top;
  const type = { fontSize: wide ? 62 : 42, lineHeight: line, letterSpacing: -1 };
  const margin = wide ? 72 : 34;
  return (
    <View style={{ backgroundColor: colors.surface, flex: wide ? 1.15 : undefined, overflow: 'hidden' }}>
      <RuledPaper gap={line} offset={top} margin={margin} />
      <View style={{ paddingTop: top, paddingLeft: margin + (wide ? 34 : 18), paddingRight: spacing.lg, paddingBottom: wide ? 0 : line, flex: wide ? 1 : undefined }}>
        <View style={{ height: line * (wide ? 2 : 1.75), justifyContent: 'center' }}>
          <Wordmark size={wide ? 42 : 34} />
        </View>
        {/* Moves the letters down so their feet touch the printed line. */}
        <View style={{ marginTop: wide ? line : line * 0.25, transform: [{ translateY: line * 0.14 }] }} accessible accessibilityRole="header" accessibilityLabel="Pick up where you left off">
          <Txt variant="display" style={type}>
            Pick up
          </Txt>
          <Txt variant="display" style={type}>
            where you
          </Txt>
          <Highlighted delay={450}>
            <Txt variant="display" color={colors.onHighlight} style={type}>
              left off
            </Txt>
          </Highlighted>
        </View>
        {wide ? (
          <Txt muted style={{ marginTop: line * 0.6, fontSize: 18, lineHeight: 27, maxWidth: 380 }}>
            Your courses, tests, marks and certificates, on your phone and your computer.
          </Txt>
        ) : null}
      </View>
      {wide ? (
        <View style={{ position: 'absolute', right: -34, bottom: -46, flexDirection: 'row', alignItems: 'flex-end' }} aria-hidden importantForAccessibility="no-hide-descendants">
          <Book id="cover-5" title="Tests" width={150} style={{ transform: [{ rotate: '-13deg' }, { translateY: 34 }], marginRight: -46 }} />
          <Book id="cover-0" title="Courses" width={196} style={{ transform: [{ rotate: '7deg' }] }} />
        </View>
      ) : null}
    </View>
  );
}

export default function SignInScreen() {
  const { signIn } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardSpace();
  const { width } = useWindowDimensions();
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
        <Paper wide />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.xxl }} keyboardShouldPersistTaps="handled">
          {form}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <Paper wide={false} />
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
