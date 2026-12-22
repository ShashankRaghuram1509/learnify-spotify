import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

/**
 * A 16:9 video with the platform's own controls. When onWatchedMinute is given it is called after every
 * full minute of actual playback (pauses don't count), which feeds the "video minutes" stat.
 */
export function VideoPlayer({ uri, onWatchedMinute }: { uri: string; onWatchedMinute?: () => void }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const seconds = useRef(0);
  const callback = useRef(onWatchedMinute);
  useEffect(() => {
    callback.current = onWatchedMinute;
  });

  useEffect(() => {
    if (!isPlaying || !callback.current) return;
    const timer = setInterval(() => {
      seconds.current += 1;
      if (seconds.current >= 60) {
        seconds.current = 0;
        callback.current?.();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying]);

  return (
    <View style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' }}>
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        nativeControls
        contentFit="contain"
        fullscreenOptions={{ enable: true }}
        allowsPictureInPicture
      />
    </View>
  );
}
