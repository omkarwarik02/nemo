import { useRef, useState } from 'react';
import { type TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import Animated from 'react-native-reanimated';
import { AuthShell } from '@/components/auth/AuthShell';
import { SwitchLink } from '@/components/auth/SwitchLink';
import { Button, TextField } from '@/components/ui';
import type { NemoExpression } from '@/components/nemo';
import { useAuth } from '@/providers/AuthProvider';
import { useShake } from '@/hooks/useShake';
import { ApiError } from '@/lib/api';
import { check, validate, type FieldErrors } from '@/lib/validation';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { space, themed } from '@/theme';

type Field = 'email' | 'password';
type Phase = 'idle' | 'submitting' | 'success' | 'error';

export default function SignIn() {
  const { signIn } = useAuth();
  const [values, setValues] = useState<Record<Field, string>>({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [phase, setPhase] = useState<Phase>('idle');
  const [formError, setFormError] = useState<string>();
  const [welcomeName, setWelcomeName] = useState('');
  const { style: shakeStyle, shake } = useShake();

  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const rules: Record<Field, (v: string) => string | undefined> = { email: validate.email, password: validate.password };

  const set = (field: Field) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: rules[field](text) }));
    if (phase === 'error') setPhase('idle');
  };

  const fail = (fieldErrors: FieldErrors<Field>, message?: string) => {
    setErrors(fieldErrors);
    setFormError(message);
    setPhase('error');
    haptics.error();
    shake();
    const first = (['email', 'password'] as Field[]).find((f) => fieldErrors[f]);
    if (first) ({ email: emailRef, password: passwordRef })[first].current?.focus();
  };

  const submit = async () => {
    if (phase === 'submitting' || phase === 'success') return;
    const errs = check({ email: () => rules.email(values.email), password: () => rules.password(values.password) });
    if (Object.keys(errs).length) return fail(errs, 'I need your email and password to find your account.');

    setPhase('submitting');
    setFormError(undefined);
    try {
      const user = await signIn(values.email.trim(), values.password);
      setWelcomeName(user.name.split(/\s+/)[0] ?? '');
      setPhase('success');
      haptics.success();
      setTimeout(() => router.replace(flow.homeFor(user)), 1000);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError('Something went wrong. Please try again.', 0, 'unknown');
      // Wrong credentials: clear the password so they can retype it, keep the email.
      if (err.isUnauthorized) setValues((v) => ({ ...v, password: '' }));
      fail(err.fields as FieldErrors<Field>, err.message);
    }
  };

  const [expression, line]: [NemoExpression, string] =
    phase === 'success'
      ? ['celebrating', `Welcome back, ${welcomeName}!`]
      : phase === 'submitting'
        ? ['thinking', 'Finding your account…']
        : phase === 'error' && formError
          ? ['concerned', formError]
          : ['idle', 'Welcome back! Good to see you again.'];

  return (
    <AuthShell
      title="Sign in"
      nemoExpression={expression}
      nemoLine={line}
      footer={
        <>
          <Button
            label={phase === 'success' ? 'Signed in' : 'Sign in'}
            commit
            loading={phase === 'submitting'}
            disabled={phase === 'success'}
            onPress={submit}
          />
          <SwitchLink prompt="New to Nemo?" action="Create an account" onPress={() => router.replace(flow.signUp)} />
        </>
      }
    >
      <Animated.View style={[styles.fields, shakeStyle]}>
        <TextField
          ref={emailRef}
          label="Email"
          placeholder="you@example.com"
          value={values.email}
          onChangeText={set('email')}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
        />
        <TextField
          ref={passwordRef}
          label="Password"
          placeholder="Your password"
          value={values.password}
          onChangeText={set('password')}
          error={errors.password}
          secure
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
      </Animated.View>
    </AuthShell>
  );
}

const styles = themed(() => ({
  fields: { gap: space.lg },
}));
