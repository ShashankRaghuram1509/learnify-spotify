import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { spacing } from '@/theme';

import { Button, Txt } from './ui';

/**
 * A 16:9 video with the platform's own controls. When onWatchedMinute is given it is called after every
 * full minute of actual playback (pauses don't count), which feeds the "video minutes" stat.
 *
 * Private videos have links that expire. The player keeps the link it started with, so reloading the course in the
 * background never restarts the video; when the link has run out, "Try again" fetches a new one with onExpired.
 * Give the component a `key` per video.
 */
export function VideoPlayer({ uri, onWatchedMinute, onExpired }: { uri: string; onWatchedMinute?: () => void; onExpired?: () => Promise<unknown> }) {
  const [source] = useState(uri);
  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const [retrying, setRetrying] = useState(false);
  const position = useRef(0);
  const latest = useRef(uri);
  const seconds = useRef(0);
  const callback = useRef(onWatchedMinute);
  useEffect(() => {
    callback.current = onWatchedMinute;
    latest.current = uri;
  });

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      position.current = player.currentTime;
      if (!callback.current) return;
      seconds.current += 1;
      if (seconds.current >= 60) {
        seconds.current = 0;
        callback.current();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying, player]);

  const retry = async () => {
    setRetrying(true);
    try {
      await onExpired?.();
      await new Promise((resolve) => setTimeout(resolve, 0)); // let the new link arrive in `latest`
      await player.replaceAsync(latest.current);
      player.seekBy(position.current); // a new link starts at zero
      player.play();
    } catch {
      // the error stays on screen
    } finally {
      setRetrying(false);
    }
  };

  return (
    <View style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' }}>
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        nativeControls={status !== 'error'}
        contentFit="contain"
        fullscreenOptions={{ enable: true }}
        allowsPictureInPicture
      />
      {status === 'error' ? (
        <View
          style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg, backgroundColor: 'rgba(0,0,0,0.75)' }}
        >
          <Txt color="#FFFFFF" center>
            This video can’t be played right now.
          </Txt>
          <Button title="Try again" size="sm" icon="refresh" loading={retrying} onPress={retry} />
        </View>
      ) : null}
    </View>
  );
}
