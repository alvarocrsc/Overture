import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import {
  KeyboardAvoidingView,
  KeyboardStickyView,
} from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Dimensions, Spacing } from '@/src/lib/colors';
import { BackButton } from './BackButton';
import { PrimaryButton } from './PrimaryButton';
import { ProgressBar } from './ProgressBar';
import { SkipButton } from './SkipButton';

const TOP_BAR_OFFSET = 10;
const TOP_BAR_HEIGHT = 44;

interface OnboardingScreenProps {
  currentStep: number;
  totalSteps: number;
  onSkip?: () => void;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  continueLoading?: boolean;
  onBack?: () => void;
  hideContinue?: boolean;
  hideTopBar?: boolean;
  scrollable?: boolean;
  children: React.ReactNode;
}

export function OnboardingScreen({
  currentStep,
  totalSteps,
  onSkip,
  onContinue,
  continueLabel = 'Continue',
  continueDisabled = false,
  continueLoading = false,
  onBack,
  hideContinue = false,
  hideTopBar = false,
  scrollable = true,
  children,
}: OnboardingScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: Colors.background }]}>
      {hideTopBar ? (
        <View style={{ height: insets.top + TOP_BAR_OFFSET + TOP_BAR_HEIGHT }} />
      ) : (
        <View style={[styles.topBar, { marginTop: insets.top + TOP_BAR_OFFSET }]}>
          <View style={styles.backButtonWrapper}>
            <BackButton onPress={onBack} />
          </View>
          <ProgressBar currentStep={currentStep} totalSteps={totalSteps} />
          {onSkip ? (
            <SkipButton onPress={onSkip} />
          ) : (
            <View style={styles.skipPlaceholder} />
          )}
        </View>
      )}

      {scrollable ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.flex}>{children}</View>
      )}

      {!hideContinue && (
        <KeyboardStickyView offset={{ closed: 0, opened: 8 }}>
          <View style={[styles.bottom, { paddingBottom: insets.bottom }]}>
            <PrimaryButton
              label={continueLabel}
              onPress={onContinue}
              disabled={continueDisabled}
              loading={continueLoading}
            />
          </View>
        </KeyboardStickyView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenH,
    height: TOP_BAR_HEIGHT,
  },
  backButtonWrapper: {
    width: Dimensions.skipButtonWidth,
    alignItems: 'flex-start',
  },
  skipPlaceholder: {
    width: Dimensions.skipButtonWidth,
    height: Dimensions.skipButtonHeight,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.screenH,
    paddingVertical: 24,
  },
  bottom: {
    alignItems: 'center',
    paddingTop: 12,
  },
});
