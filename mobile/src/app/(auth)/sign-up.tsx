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

type Field = 'name' | 'email' | 'password';
type Phase = 'idle' | 'submitting' | 'success' | 'error';

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? '';

export default function SignUp() {
  const { signUp } = useAuth();
  const [values, setValues] = useState<Record<Field, string>>({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [phase, setPhase] = useState<Phase>('idle');
  const [formError, setFormError] = useState<string>();
  const { style: shakeStyle, shake } = useShake();

  const nameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const rules: Record<Field, (v: string) => string | undefined> = {
    name: validate.name,
    email: validate.email,
    password: validate.newPassword,
  };

  const set = (field: Field) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    // Once a field has shown an error, re-check as they type so it clears the moment it's fixed.
    if (errors[field]) setErrors((e) => ({ ...e, [field]: rules[field](text) }));
    if (phase === 'error') setPhase('idle');
  };

  const blur = (field: Field) => () => {
    if (values[field]) setErrors((e) => ({ ...e, [field]: rules[field](values[field]) }));
  };

  const fail = (fieldErrors: FieldErrors<Field>, message?: string) => {
    setErrors(fieldErrors);
    setFormError(message);
    setPhase('error');
    haptics.error();
    shake();
    const first = (['name', 'email', 'password'] as Field[]).find((f) => fieldErrors[f]);
    if (first) ({ name: nameRef, email: emailRef, password: passwordRef })[first].current?.focus();
  };

  const submit = async () => {
    if (phase === 'submitting' || phase === 'success') return;
    const errs = check({ name: () => rules.name(values.name), email: () => rules.email(values.email), password: () => rules.password(values.password) });
    if (Object.keys(errs).length) return fail(errs, 'A couple of things need fixing first.');

    setPhase('submitting');
    setFormError(undefined);
    try {
      const user = await signUp(values.name.trim(), values.email.trim(), values.password);
      setPhase('success');
      haptics.success();
      // Let Nemo celebrate for a beat before moving on.
      setTimeout(() => router.replace(flow.homeFor(user)), 1100);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError('Something went wrong. Please try again.', 0, 'unknown');
      fail(err.fields as FieldErrors<Field>, err.message);
    }
  };

  const name = firstName(values.name);
  const [expression, line]: [NemoExpression, string] =
    phase === 'success'
      ? ['celebrating', `Welcome aboard, ${name}! Let's make your money make sense.`]
      : phase === 'submitting'
        ? ['thinking', 'Setting up your space…']
        : phase === 'error' && formError
          ? ['concerned', formError]
          : name
            ? ['idle', `Nice to meet you, ${name}!`]
            : ['idle', "Hi, I'm Nemo. Let's get you set up. It only takes a minute."];

  return (
    <AuthShell
      title="Create your account"
      nemoExpression={expression}
      nemoLine={line}
      footer={
        <>
          <Button
            label={phase === 'success' ? 'All set!' : 'Create account'}
            commit
            loading={phase === 'submitting'}
            disabled={phase === 'success'}
            onPress={submit}
          />
          <SwitchLink prompt="Already have an account?" action="Sign in" onPress={() => router.replace(flow.signIn)} />
        </>
      }
    >
      <Animated.View style={[styles.fields, shakeStyle]}>
        <TextField
          ref={nameRef}
          label="Your name"
          placeholder="What should I call you?"
          value={values.name}
          onChangeText={set('name')}
          onBlur={blur('name')}
          error={errors.name}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          submitBehavior="submit"
        />
        <TextField
          ref={emailRef}
          label="Email"
          placeholder="you@example.com"
          value={values.email}
          onChangeText={set('email')}
          onBlur={blur('email')}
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
          placeholder="At least 8 characters"
          value={values.password}
          onChangeText={set('password')}
          onBlur={blur('password')}
          error={errors.password}
          hint={values.password.length >= 8 ? 'Looks good.' : 'At least 8 characters.'}
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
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
