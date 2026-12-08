'use client';

import React, { useState } from 'react';
import { saveAvatar } from '@/lib/avatarActions';
import { AVATAR_PX } from '@/lib/avatar';

/** Crops the picked image to a square and shrinks it before it leaves the browser. */
async function toAvatar(file: File): Promise<string> {
    const img = await createImageBitmap(file);
    const side = Math.min(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = AVATAR_PX;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // transparent PNGs would otherwise turn black
    ctx.fillRect(0, 0, AVATAR_PX, AVATAR_PX);
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AVATAR_PX, AVATAR_PX);
    return canvas.toDataURL('image/jpeg', 0.85);
}

export default function AvatarPicker({ src, name }: { src?: string | null; name: string }) {
    const [photo, setPhoto] = useState(src);
    const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: boolean }>({});

    const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setState({ busy: true });
        try {
            const dataUrl = await toAvatar(file);
            const res = await saveAvatar(dataUrl);
            if (res.error) return setState({ error: res.error });
            setPhoto(dataUrl);
            setState({ saved: true });
        } catch {
            setState({ error: 'That file could not be read as an image' });
        }
    };

    return (
        <div className="d-flex flex-column align-items-center mb-3">
            {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={name} className="rounded-circle border" style={{ width: 140, height: 140, objectFit: 'cover' }} />
            ) : (
                <div className="rounded-circle bg-light border d-flex align-items-center justify-content-center" style={{ width: 140, height: 140 }}>
                    <i className="bi bi-person text-secondary" style={{ fontSize: '4rem' }} aria-hidden="true" />
                </div>
            )}
            <label className="btn btn-sm btn-outline-secondary mt-3 mb-0">
                <i className="bi bi-camera me-1" aria-hidden="true" />
                {state.busy ? 'Saving…' : 'Change photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={pick} disabled={state.busy} />
            </label>
            <div role="status" className={`small mt-2 ${state.error ? 'text-danger' : 'text-success'}`}>{state.error ?? (state.saved ? 'Photo updated' : '')}</div>
        </div>
    );
}
