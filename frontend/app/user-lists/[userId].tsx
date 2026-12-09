import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import {
  Colors,
  FontFamily,
  LetterSpacing,
  TAB_BAR_BOTTOM_OFFSET,
  TAB_BAR_HEIGHT,
} from '@/src/lib/colors';
import { useAuth } from '@/src/context/AuthContext';
import { useMyLists, useUserLists } from '@/src/hooks/use-lists';
import { UserListRow } from '@/src/components/lists/UserListRow';
import BottomDrawer from '@/src/components/drawers/BottomDrawer';
import CreateListDrawerContent from '@/src/components/drawers/CreateListDrawerContent';
import type { ListSummary } from '@/src/types/lists.types';

const SCREEN_H_PAD = 20;
const CREATE_BTN_TOP = 125;
const CREATE_BTN_H = 40;
const ROW_GAP = 15;
const TITLE_TOP = 71;

export default function UserListsScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ userId: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const userId = Number(params.userId);
  const isOwn = user != null && userId === user.id;

  const myListsQ = useMyLists();
  const userListsQ = useUserLists(isOwn ? null : userId);

  const listsQuery = isOwn ? myListsQ : userListsQ;
  const lists: ListSummary[] = listsQuery.data ?? [];

  const [drawerVisible, setDrawerVisible] = useState(false);

  const handleCreatePress = (): void => setDrawerVisible(true);
  const handleDrawerClose = (): void => setDrawerVisible(false);

  const handleListCreated = (newList: ListSummary): void => {
    setDrawerVisible(false);
    router.push(`/list/${newList.id}`);
  };

  const handleRowPress = (list: ListSummary): void => {
    router.push(`/list/${list.id}`);
  };

  const listHeaderContent = (
    <>
      {isOwn && (
        <Pressable
          style={({ pressed }) => [
            styles.createBtn,
            pressed && styles.createBtnPressed,
          ]}
          onPress={handleCreatePress}
        >
          <Text style={styles.createBtnText}>Create new list</Text>
          <Ionicons
            name="add"
            size={15.75}
            color={Colors.white}
            style={styles.createBtnIcon}
          />
        </Pressable>
      )}
    </>
  );

  const contentPaddingTop = TITLE_TOP + 24 + CREATE_BTN_TOP - TITLE_TOP;
  const paddingBottom =
    insets.bottom + TAB_BAR_HEIGHT + TAB_BAR_BOTTOM_OFFSET + 16;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <Pressable
        style={[styles.backBtn, { top: insets.top + 10 }]}
        onPress={() => router.back()}
        hitSlop={8}
      >
        <Ionicons name="chevron-back" size={24} color={Colors.white} />
      </Pressable>

      <Text style={[styles.title, { top: insets.top + TITLE_TOP - 34 }]}>
        Lists
      </Text>

      {listsQuery.isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={Colors.white} />
        </View>
      ) : (
        <FlatList
          data={lists}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <UserListRow list={item} onPress={() => handleRowPress(item)} />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={listHeaderContent}
          ListHeaderComponentStyle={styles.listHeader}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingTop: insets.top + contentPaddingTop,
              paddingBottom,
            },
          ]}
          showsVerticalScrollIndicator={false}
        />
      )}

      <BottomDrawer
        visible={drawerVisible}
        onClose={handleDrawerClose}
        backdropImageUri={null}
        logoUri={null}
        titleFallback="New List"
        showDoneButton={false}
      >
        <CreateListDrawerContent
          tmdbId={0}
          mediaType="film"
          onBack={handleDrawerClose}
          onListCreated={handleListCreated}
        />
      </BottomDrawer>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  backBtn: {
    position: 'absolute',
    left: 30,
    zIndex: 10,
  },
  title: {
    position: 'absolute',
    alignSelf: 'center',
    fontFamily: FontFamily.extraBold,
    fontSize: 24,
    color: Colors.white,
    letterSpacing: LetterSpacing.tight,
    zIndex: 10,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: SCREEN_H_PAD,
  },
  listHeader: {
    marginBottom: ROW_GAP,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#292929',
    borderRadius: 12,
    height: CREATE_BTN_H,
    paddingLeft: 20,
    marginLeft: 5,
    marginRight: 5,
  },
  createBtnPressed: {
    opacity: 0.7,
  },
  createBtnText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: Colors.white,
  },
  createBtnIcon: {
    marginRight: 21,
  },
  separator: {
    height: ROW_GAP,
  },
});
