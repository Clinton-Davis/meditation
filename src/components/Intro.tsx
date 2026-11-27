// Animated logo (design/Animate_logo.mp4) played once when the app opens, then faded into the app.
// The system splash (static logo, same background) stays up until the video's first frame is drawn,
// so the hand-over is seamless. Tap to skip.
import * as SplashScreen from 'expo-splash-screen';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';

/** Background of the logo artwork; also the splash background in app.json. */
export const INTRO_BG = '#100203';
/** The animation has a sound track. Off, so opening the app never interrupts other audio. */
const PLAY_SOUND = false;
/** Safety net: never hold the app back longer than this, even if the video stalls. */
const MAX_MS = 7000;
const FADE_MS = 450;

export function Intro({ onDone }: { onDone: () => void }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const finished = useRef(false);
  const player = useVideoPlayer(require('../../assets/video/intro.mp4'), (p) => {
    p.loop = false;
    p.muted = !PLAY_SOUND;
    p.audioMixingMode = 'mixWithOthers';
  });

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    SplashScreen.hide();
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(() => onDone());
  }, [opacity, onDone]);

  useEffect(() => {
    const end = player.addListener('playToEnd', finish);
    const status = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') finish();
    });
    const timeout = setTimeout(finish, MAX_MS);
    return () => {
      end.remove();
      status.remove();
      clearTimeout(timeout);
    };
  }, [player, finish]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessibilityLabel="Skip intro">
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls={false}
          onFirstFrameRender={() => {
            SplashScreen.hide();
            player.play();
          }}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: INTRO_BG, zIndex: 10 },
});
