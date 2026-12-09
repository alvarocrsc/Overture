import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { CatAvatar } from './CatAvatar';

interface UserAvatarProps {
  avatarUrl: string | null;
  username: string;
  size?: number;
  borderColor?: string;
  borderWidth?: number;
}

export function UserAvatar({
  avatarUrl,
  username,
  size = 40,
  borderColor,
  borderWidth = 0,
}: UserAvatarProps): React.JSX.Element {
  const showBorder = borderWidth > 0 && borderColor != null;

  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, borderRadius: size / 2 },
        showBorder && {
          borderWidth,
          borderColor,
          width: size + borderWidth * 2,
          height: size + borderWidth * 2,
          borderRadius: (size + borderWidth * 2) / 2,
        },
      ]}
    >
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
        />
      ) : (
        <CatAvatar username={username} size={size} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
  },
});
