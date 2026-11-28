/// <reference types="vite/client" />

// Allow CSS side-effect imports
declare module '*.css' {
  const content: string;
  export default content;
}
