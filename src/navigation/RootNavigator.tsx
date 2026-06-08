import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme } from '@react-navigation/native';

// Screens
import OnboardingScreen from '../screens/OnboardingScreen';
import InboxScreen from '../screens/InboxScreen';
import ConversationScreen from '../screens/ConversationScreen';
import SettingsScreen from '../screens/SettingsScreen';
import LogsScreen from '../screens/LogsScreen';

export type RootStackParamList = {
  Onboarding: undefined;
  Main: undefined;
  Conversation: { from: string };
};

export type MainTabParamList = {
  Inbox: undefined;
  Settings: undefined;
  Logs: undefined;
};

// Design Colors & Custom Navigation Themes
export const DarkThemeCustom = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: '#6366f1', // Indigo
    background: '#0f172a', // Slate 900
    card: '#1e293b', // Slate 800
    text: '#f8fafc', // Slate 50
    border: '#334155', // Slate 700
    notification: '#ef4444',
  },
};

export const LightThemeCustom = {
  ...DefaultTheme,
  dark: false,
  colors: {
    ...DefaultTheme.colors,
    primary: '#6366f1', // Indigo
    background: '#f8fafc', // Slate 50
    card: '#ffffff', // White
    text: '#0f172a', // Slate 900
    border: '#cbd5e1', // Slate 300
    notification: '#ef4444',
  },
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function MainTabNavigator() {
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size, focused }) => {
          let iconName = '';

          if (route.name === 'Inbox') {
            iconName = focused ? 'message' : 'message-outline';
          } else if (route.name === 'Settings') {
            iconName = focused ? 'cog' : 'cog-outline';
          } else if (route.name === 'Logs') {
            iconName = focused ? 'text-box' : 'text-box-outline';
          }

          return (
            <MaterialCommunityIcons name={iconName} size={size} color={color} />
          );
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: isDarkMode ? '#64748b' : '#94a3b8',
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          elevation: 8,
          shadowOpacity: 0.1,
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
        },
        headerStyle: {
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTitleStyle: {
          fontWeight: 'bold',
          fontSize: 18,
          color: colors.text,
        },
        headerTintColor: colors.text,
      })}
    >
      <Tab.Screen
        name="Inbox"
        component={InboxScreen}
        options={{ title: 'Mensagens' }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Configurações' }}
      />
      <Tab.Screen
        name="Logs"
        component={LogsScreen}
        options={{ title: 'Logs Técnicos' }}
      />
    </Tab.Navigator>
  );
}

interface RootNavigatorProps {
  initialRoute: keyof RootStackParamList;
}

export default function RootNavigator({ initialRoute }: RootNavigatorProps) {
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  return (
    <Stack.Navigator
      initialRouteName={initialRoute}
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.card,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen
        name="Onboarding"
        component={OnboardingScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Main"
        component={MainTabNavigator}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Conversation"
        component={ConversationScreen}
        options={{
          title: 'Conversa',
        }}
      />
    </Stack.Navigator>
  );
}
