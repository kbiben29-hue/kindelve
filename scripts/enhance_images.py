"""Upscale + denoise card images with Real-ESRGAN general v3 (SRVGGNetCompact).
usage: enhance.py DENOISE SCALE OUT_DIR file...   (DENOISE 0..1, SCALE output factor vs input)"""
import sys, os, torch, torch.nn as nn, torch.nn.functional as F, numpy as np, cv2

class SRVGG(nn.Module):
    def __init__(s, nf=64, nc=32, up=4):
        super().__init__()
        b = [nn.Conv2d(3, nf, 3, 1, 1), nn.PReLU(nf)]
        for _ in range(nc):
            b += [nn.Conv2d(nf, nf, 3, 1, 1), nn.PReLU(nf)]
        b += [nn.Conv2d(nf, 3 * up * up, 3, 1, 1)]
        s.body = nn.ModuleList(b); s.up = nn.PixelShuffle(up)
    def forward(s, x):
        o = x
        for m in s.body: o = m(o)
        return s.up(o) + F.interpolate(x, scale_factor=4, mode='nearest')

M = 'models/'  # put realesr-general-x4v3.pth and realesr-general-wdn-x4v3.pth here (Real-ESRGAN v0.2.5.0 release)
def load(dn):
    a = torch.load(M + 'realesr-general-x4v3.pth', map_location='cpu')['params']
    b = torch.load(M + 'realesr-general-wdn-x4v3.pth', map_location='cpu')['params']
    net = SRVGG(); net.load_state_dict({k: dn * a[k] + (1 - dn) * b[k] for k in a}); net.eval()
    return net

def rounded_mask(W, H):
    R = round(38 * W / 750)
    m = np.zeros((H, W), np.uint8)
    cv2.rectangle(m, (R, 0), (W - R, H), 255, -1); cv2.rectangle(m, (0, R), (W, H - R), 255, -1)
    for cx, cy in ((R, R), (W - R - 1, R), (R, H - R - 1), (W - R - 1, H - R - 1)):
        cv2.circle(m, (cx, cy), R, 255, -1, lineType=cv2.LINE_AA)
    return m

def run(net, rgb, tile=256, pad=12):
    h, w = rgb.shape[:2]; out = np.zeros((h * 4, w * 4, 3), np.float32)
    x = torch.from_numpy(rgb.transpose(2, 0, 1)).float().div(255)[None]
    with torch.inference_mode():
        for y0 in range(0, h, tile):
            for x0 in range(0, w, tile):
                y1, x1 = min(y0 + tile, h), min(x0 + tile, w)
                py0, px0, py1, px1 = max(y0 - pad, 0), max(x0 - pad, 0), min(y1 + pad, h), min(x1 + pad, w)
                o = net(x[:, :, py0:py1, px0:px1])[0].permute(1, 2, 0).numpy()
                out[y0*4:y1*4, x0*4:x1*4] = o[(y0-py0)*4:(y0-py0)*4+(y1-y0)*4, (x0-px0)*4:(x0-px0)*4+(x1-x0)*4]
    return np.clip(out * 255 + .5, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    torch.set_num_threads(2)
    dn, sc, od = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
    net = load(dn)
    for f in sys.argv[4:]:
        im = cv2.imread(f, cv2.IMREAD_UNCHANGED)
        bgr = im[:, :, :3]; alpha = im[:, :, 3] if im.shape[2] == 4 else None
        # fill transparent corners with edge colour so they don't bleed dark into the upscale
        bgr = cv2.fastNlMeansDenoisingColored(np.ascontiguousarray(bgr), None, 3, 3, 7, 21)  # flatten linen/print texture
        if alpha is not None:
            bgr = cv2.inpaint(bgr, (alpha < 128).astype(np.uint8) * 255, 3, cv2.INPAINT_TELEA)
        up = run(net, cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        h, w = bgr.shape[:2]; W, H = round(w * sc), round(h * sc)
        up = cv2.cvtColor(cv2.resize(up, (W, H), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2BGR)
        if alpha is not None:
            a = rounded_mask(W, H) if (w, h) == (750, 1048) else cv2.resize(alpha, (W, H), interpolation=cv2.INTER_CUBIC)
            up = np.dstack([up, a])
        out = os.path.join(od, f); os.makedirs(os.path.dirname(out), exist_ok=True)
        cv2.imwrite(out, up, [cv2.IMWRITE_WEBP_QUALITY, 92])
        print(out, flush=True)
