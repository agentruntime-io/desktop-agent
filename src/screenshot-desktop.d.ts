declare module 'screenshot-desktop' {
    type ScreenshotOptions = {
        format?: 'png' | 'jpg';
        screen?: number;
    };
    function screenshot(opts?: ScreenshotOptions): Promise<Buffer>;
    export default screenshot;
}
