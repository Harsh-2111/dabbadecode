"""
Quick sanity check: can a SIMPLE classical pipeline (HSV threshold -> morphology -> contour
-> geometric rules) read this dataset? This is NOT the final backend; it only proves the
labels are correct and the task is solvable.   Usage: python sanity_check.py dataset
"""
import sys, os, csv, math
import cv2, numpy as np
from collections import defaultdict

# OpenCV HSV hue ranges (0-179)
RANGES = {"Red": [(0, 10), (170, 179)], "Yellow": [(18, 35)], "Green": [(40, 85)], "Blue": [(95, 130)]}

def color_mask(hsv, name):
    m = np.zeros(hsv.shape[:2], np.uint8)
    for lo, hi in RANGES[name]:
        m |= cv2.inRange(hsv, (lo, 70, 25), (hi, 255, 255))
    return m

def classify_shape(cnt):
    area = cv2.contourArea(cnt); per = cv2.arcLength(cnt, True)
    if per == 0: return "Unknown"
    circ = 4 * math.pi * area / per ** 2
    solidity = area / max(cv2.contourArea(cv2.convexHull(cnt)), 1)
    corners = len(cv2.approxPolyDP(cnt, 0.04 * per, True))
    if solidity < 0.82: return "Star"
    if corners == 3: return "Triangle"
    if corners == 4: return "Square"
    if circ > 0.80: return "Circle"
    return "Unknown"

def predict(img):
    img = cv2.GaussianBlur(img, (5, 5), 0)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    best, best_mask = None, None
    for name in RANGES:
        m = color_mask(hsv, name)
        k = np.ones((5, 5), np.uint8)
        m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k)
        if best is None or m.sum() > best_mask.sum(): best, best_mask = name, m
    cnts, _ = cv2.findContours(best_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts: return "None", "Unknown"
    return best, classify_shape(max(cnts, key=cv2.contourArea))

root = sys.argv[1] if len(sys.argv) > 1 else "dataset"
tot = defaultdict(lambda: [0, 0, 0]); errs = defaultdict(int)
for r in csv.DictReader(open(os.path.join(root, "labels.csv"))):
    c, s = predict(cv2.imread(os.path.join(root, "images", r["filename"])))
    t = tot[r["lighting"]]; t[0] += 1; t[1] += c == r["true_color"]; t[2] += s == r["true_shape"]
    if s != r["true_shape"]: errs[(r["true_shape"], s)] += 1
n = sum(v[0] for v in tot.values())
for l, (k, cc, sc) in tot.items(): print(f"{l:7s} n={k:3d}  color={cc/k:.1%}  shape={sc/k:.1%}")
print(f"overall color={sum(v[1] for v in tot.values())/n:.1%}  shape={sum(v[2] for v in tot.values())/n:.1%}")
print("shape confusions (true -> predicted):", dict(errs))
