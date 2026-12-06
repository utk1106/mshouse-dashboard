import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';

function SkeletonBlock({ className }: { className: string }) {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return <Animated.View style={{ opacity }} className={`bg-line rounded-lg ${className}`} />;
}

interface Props {
  lines?: number;
}

export function SkeletonRow({ lines = 3 }: Props) {
  return (
    <>
      {Array.from({ length: lines }).map((_, i) => (
        <View key={i} className="flex-row items-center px-4 py-3.5 gap-3">
          <SkeletonBlock className="w-8 h-8 rounded-full" />
          <View className="flex-1 gap-2">
            <SkeletonBlock className="h-3 w-2/3" />
            <SkeletonBlock className="h-2.5 w-1/3" />
          </View>
          <SkeletonBlock className="h-3 w-14" />
        </View>
      ))}
    </>
  );
}
