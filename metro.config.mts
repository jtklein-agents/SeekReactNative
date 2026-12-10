import type { MetroConfig } from "@react-native/metro-config";
import { getDefaultConfig, mergeConfig } from "@react-native/metro-config";
import { withRozenite } from "@rozenite/metro";
import { withRozeniteRequireProfiler } from "@rozenite/require-profiler-plugin/metro";
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

// Metro imports this file as an ES module, which has no __dirname
const projectRoot = path.dirname( fileURLToPath( import.meta.url ) );
// bundleMode is a CommonJS folder with no package exports, which an ES module import cannot resolve
const { bundleModeMetroConfig } = createRequire( import.meta.url )( "react-native-worklets/bundleMode" );

const {
  resolver: { sourceExts },
} = getDefaultConfig( projectRoot );

// Metro configuration for React Native: https://reactnative.dev/docs/metro
const config: MetroConfig = {
  resolver: {
    sourceExts:
      process.env.MOCK_MODE === "e2e"
        ? ["e2e-mock.ts", ...sourceExts]
        : sourceExts,
    assetExts: [
      "tflite",
      "csv",
      "bmp",
      "gif",
      "jpg",
      "jpeg",
      "png",
      "psd",
      "svg",
      "webp",
      // Video formats
      "m4v",
      "mov",
      "mp4",
      "mpeg",
      "mpg",
      "webm",
      // Audio formats
      "aac",
      "aiff",
      "caf",
      "m4a",
      "mp3",
      "wav",
      // Document formats
      "html",
      "json",
      "pdf",
      "yaml",
      "yml",
      // Font formats
      "otf",
      "ttf",
      // Archives (virtual files)
      "zip",
    ],
  },
  transformer: {
    getTransformOptions: async () => ( {
      transform: {
        experimentalImportSupport: true,
        inlineRequires: true,
      },
    } ),
  },
};

export default withRozenite(
  mergeConfig( getDefaultConfig( projectRoot ), bundleModeMetroConfig, config ),
  {
    enabled: process.env.WITH_ROZENITE === "true",
    enhanceMetroConfig: ( _config ) => withRozeniteRequireProfiler( _config ),
  },
);
