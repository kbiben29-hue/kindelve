"""Find the card in each photo/scan, straighten it, and save a 750x1048 PNG with rounded corners."""
import cv2, numpy as np, sys, os, json

W, H, R = 750, 1048, 38

def order(pts):
    pts = pts.reshape(4, 2).astype(np.float32)
    s = pts.sum(1); d = np.diff(pts, axis=1).ravel()
    return np.array([pts[s.argmin()], pts[d.argmin()], pts[s.argmax()], pts[d.argmax()]], np.float32)

def find_quad(img):
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    green = cv2.inRange(hsv, (40, 90, 40), (90, 255, 255))
    white = cv2.inRange(hsv, (0, 0, 215), (180, 30, 255))
    gfrac = green.mean() / 255
    if gfrac > 0.15:
        bg = green; mode = "tray"
        # also treat dark table/edges outside the tray as background via flood from border later
    else:
        # white margin only if the border of the image is mostly white
        border = np.concatenate([white[:8].ravel(), white[-8:].ravel(), white[:, :8].ravel(), white[:, -8:].ravel()])
        if border.mean() / 255 > 0.6:
            bg = white; mode = "white"
        else:
            return None, "tight"
    fg = cv2.bitwise_not(bg)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(fg)
    best = None
    for i in range(1, n):
        x, y, bw, bh, a = stats[i]
        if a < 0.01 * w * h:
            continue
        touches = x <= 2 or y <= 2 or x + bw >= w - 2 or y + bh >= h - 2
        ratio = min(bw, bh) / max(bw, bh)
        score = a * (0.2 if touches else 1.0) * (1.0 if 0.55 < ratio < 0.85 else 0.3)
        if best is None or score > best[0]:
            best = (score, i)
    if best is None:
        return None, mode + "-fail"
    m = (lab == best[1]).astype(np.uint8) * 255
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    c = max(cnts, key=cv2.contourArea)
    hull = cv2.convexHull(c)
    peri = cv2.arcLength(hull, True)
    approx = None
    for eps in (0.01, 0.02, 0.03, 0.05):
        a = cv2.approxPolyDP(hull, eps * peri, True)
        if len(a) == 4:
            approx = a; break
    if approx is None:
        approx = cv2.boxPoints(cv2.minAreaRect(hull))
    return order(approx), mode

def rounded(img):
    mask = np.zeros((H, W), np.uint8)
    cv2.rectangle(mask, (R, 0), (W - R, H), 255, -1)
    cv2.rectangle(mask, (0, R), (W, H - R), 255, -1)
    for cx, cy in ((R, R), (W - R - 1, R), (R, H - R - 1), (W - R - 1, H - R - 1)):
        cv2.circle(mask, (cx, cy), R, 255, -1, lineType=cv2.LINE_AA)
    out = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA)
    out[:, :, 3] = mask
    return out

def process(src, dst, trim=0.008):
    img = cv2.imread(src)
    q, mode = find_quad(img)
    h, w = img.shape[:2]
    if q is None:
        q = np.array([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]], np.float32)
    # landscape → rotate so card is portrait
    tl, tr, br, bl = q
    wid = np.linalg.norm(tr - tl); hei = np.linalg.norm(bl - tl)
    if wid > hei:
        q = np.array([bl, tl, tr, br], np.float32)
    # trim a hair inside the edge to drop background slivers
    c = q.mean(0); q = c + (q - c) * (1 - trim)
    M = cv2.getPerspectiveTransform(q, np.array([[0, 0], [W, 0], [W, H], [0, H]], np.float32))
    warped = cv2.warpPerspective(img, M, (W, H), flags=cv2.INTER_AREA if min(w, h) > 1500 else cv2.INTER_CUBIC)
    cv2.imwrite(dst, rounded(warped))
    side = min(wid, hei)
    return mode, round(float(side))

if __name__ == "__main__":
    srcdir, dstdir = sys.argv[1], sys.argv[2]
    os.makedirs(dstdir, exist_ok=True)
    log = {}
    for f in sorted(os.listdir(srcdir)):
        if not f.endswith(".jpg"):
            continue
        log[f] = process(os.path.join(srcdir, f), os.path.join(dstdir, f[:-4] + ".png"))
    json.dump(log, open(os.path.join(dstdir, "_log.json"), "w"), indent=1)
    from collections import Counter
    print(Counter(v[0] for v in log.values()))
    for k, v in log.items():
        if v[0] != "tight":
            print(k, v)
