export const AVATAR_PX = 256;

// shortcut: the photo is stored as a small data URL in users.avatar_url; move to a storage bucket if photos need to be larger.
export function avatarError(dataUrl: unknown): string | null {
    if (typeof dataUrl !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl)) return 'Choose a photo';
    return dataUrl.length > 150_000 ? 'That photo is too large' : null;
}
