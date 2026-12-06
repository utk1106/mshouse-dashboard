// Expo replaces EXPO_PUBLIC_* vars at build time via babel-preset-expo.
// Declare the shape so TypeScript doesn't pull in @types/node.
declare const process: {
  env: {
    EXPO_PUBLIC_API_URL?: string;
    NODE_ENV?: string;
    [key: string]: string | undefined;
  };
};
