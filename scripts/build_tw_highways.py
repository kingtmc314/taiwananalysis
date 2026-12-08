#!/usr/bin/env python3
"""Build curved road geometry for 54 monitored Taiwan highways, expressways, tunnels & bridges via OSRM."""

import json
import os
import ssl
import time
import urllib.request

OUT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "public",
    "data",
    "tw-highway-segments.json",
)

# Each entry: id, routeNum, cat, zh, en, waypoints [[lat, lng], ...]
CORRIDORS = [
    # 國道1號 (10)
    ("n1-keelung-wudu", "國道1號", "freeway", "國道1號 基隆－五堵", "Freeway 1 Keelung–Wudu",
     [[25.1276, 121.7392], [25.1072, 121.7204], [25.0865, 121.6942]]),
    ("n1-wudu-yuanshan", "國道1號", "freeway", "國道1號 汐止－圓山", "Freeway 1 Xizhi–Yuanshan",
     [[25.0865, 121.6942], [25.0694, 121.6382], [25.0696, 121.5844], [25.0728, 121.5256]]),
    ("n1-yuanshan-taishan", "國道1號", "freeway", "國道1號 圓山－五股泰山", "Freeway 1 Yuanshan–Wugu–Taishan",
     [[25.0728, 121.5256], [25.0746, 121.4832], [25.0734, 121.4452], [25.0641, 121.4136]]),
    ("n1-linkou-jct", "國道1號", "freeway", "國道1號 林口－桃園機場系統", "Freeway 1 Linkou–Airport JCT",
     [[25.0641, 121.4136], [25.0654, 121.3622], [25.0528, 121.2981], [25.0185, 121.2584]]),
    ("n1-zhongli-yangmei", "國道1號", "freeway", "國道1號 中壢－楊梅", "Freeway 1 Zhongli–Yangmei",
     [[25.0185, 121.2584], [24.9762, 121.2248], [24.9384, 121.1892], [24.9094, 121.1481]]),
    ("n1-hukou-hsinchu", "國道1號", "freeway", "國道1號 湖口－新竹竹科", "Freeway 1 Hukou–Hsinchu Science Park",
     [[24.9094, 121.1481], [24.8712, 121.0558], [24.8286, 121.0114], [24.7824, 120.9998]]),
    ("n1-toufen-sanyi", "國道1號", "freeway", "國道1號 頭份－苗栗－三義", "Freeway 1 Toufen–Miaoli–Sanyi",
     [[24.7824, 120.9998], [24.6884, 120.9162], [24.5382, 120.8224], [24.4075, 120.7685]]),
    ("n1-fengyuan-changhua", "國道1號", "freeway", "國道1號 豐原－台中－彰化", "Freeway 1 Fengyuan–Taichung–Changhua",
     [[24.4075, 120.7685], [24.2528, 120.6844], [24.1714, 120.6308], [24.0725, 120.5142]]),
    ("n1-yuanlin-chiayi", "國道1號", "freeway", "國道1號 員林－西螺－嘉義", "Freeway 1 Yuanlin–Xiluo–Chiayi",
     [[24.0725, 120.5142], [23.9516, 120.5062], [23.8012, 120.4618], [23.6741, 120.4495], [23.4828, 120.4112]]),
    ("n1-tainan-kaohsiung", "國道1號", "freeway", "國道1號 台南－高雄小港", "Freeway 1 Tainan–Kaohsiung",
     [[23.4828, 120.4112], [23.2248, 120.2981], [23.0052, 120.2512], [22.7354, 120.3358], [22.6258, 120.3338], [22.5812, 120.3418]]),

    # 國道2號 (2)
    ("n2-tpe-airport", "國道2號", "freeway", "國道2號 桃園機場－機場系統", "Freeway 2 Taoyuan Airport–JCT",
     [[25.0762, 121.2328], [25.0492, 121.2364], [25.0185, 121.2584]]),
    ("n2-taoyuan-yingge", "國道2號", "freeway", "國道2號 南桃園－鶯歌系統", "Freeway 2 Taoyuan–Yingge JCT",
     [[25.0185, 121.2584], [24.9854, 121.2988], [24.9482, 121.3394]]),

    # 國道3號 (9)
    ("n3-jijin-xizhi", "國道3號", "freeway", "國道3號 基金－瑪東－汐止", "Freeway 3 Jijin–Madong–Xizhi",
     [[25.1518, 121.7034], [25.1186, 121.6942], [25.0694, 121.6382]]),
    ("n3-nangang-muzha", "國道3號", "freeway", "國道3號 南港－木柵", "Freeway 3 Nangang–Muzha",
     [[25.0694, 121.6382], [25.0418, 121.6224], [25.0042, 121.5924]]),
    ("n3-ankeng-tucheng", "國道3號", "freeway", "國道3號 安坑－中和－土城", "Freeway 3 Ankeng–Zhonghe–Tucheng",
     [[25.0042, 121.5924], [24.9668, 121.5221], [24.9824, 121.4842], [24.9652, 121.4304]]),
    ("n3-sanxia-longtan", "國道3號", "freeway", "國道3號 三峽－鶯歌－龍潭", "Freeway 3 Sanxia–Yingge–Longtan",
     [[24.9652, 121.4304], [24.9482, 121.3394], [24.8924, 121.2784], [24.8554, 121.2242]]),
    ("n3-guanxi-xiangshan", "國道3號", "freeway", "國道3號 關西－竹林－香山", "Freeway 3 Guanxi–Zhulin–Xiangshan",
     [[24.8554, 121.2242], [24.7982, 121.1684], [24.7654, 121.0692], [24.7392, 120.9228]]),
    ("n3-houlong-dajia", "國道3號", "freeway", "國道3號 後龍－通霄－大甲", "Freeway 3 Houlong–Tongxiao–Dajia",
     [[24.7392, 120.9228], [24.6114, 120.7852], [24.4824, 120.6924], [24.3358, 120.6354]]),
    ("n3-qingshui-wufeng", "國道3號", "freeway", "國道3號 清水－快官－霧峰", "Freeway 3 Qingshui–Kuaiguan–Wufeng",
     [[24.3358, 120.6354], [24.2532, 120.5924], [24.0842, 120.5884], [24.0518, 120.6844]]),
    ("n3-caotun-douliu", "國道3號", "freeway", "國道3號 草屯－名間－斗六", "Freeway 3 Caotun–Mingjian–Douliu",
     [[24.0518, 120.6844], [23.9682, 120.6742], [23.8342, 120.6894], [23.7024, 120.5942]]),
    ("n3-gukeng-linbian", "國道3號", "freeway", "國道3號 古坑－關廟－林邊", "Freeway 3 Gukeng–Guanmiao–Linbian",
     [[23.7024, 120.5942], [23.4628, 120.5024], [23.1682, 120.3824], [22.9482, 120.3242], [22.6484, 120.5024], [22.4418, 120.5112]]),

    # 國道4/5/6/8/10號 (7)
    ("n4-qingshui-tanzi", "國道4號", "freeway", "國道4號 清水－豐原－潭子", "Freeway 4 Qingshui–Fengyuan–Tanzi",
     [[24.2812, 120.5642], [24.2682, 120.6894], [24.2342, 120.7384]]),
    ("n5-nangang-pinglin", "國道5號", "freeway", "國道5號 南港－石碇－坪林", "Freeway 5 Nangang–Shiding–Pinglin",
     [[25.0398, 121.6224], [24.9964, 121.6562], [24.9378, 121.7094]]),
    ("n5-xueshan-tunnel", "國道5號", "tunnel", "雪山隧道 (國道5號 坪林－頭城 12.9km)", "Xueshan Tunnel (Freeway 5)",
     [[24.9378, 121.7094], [24.8594, 121.8054]]),
    ("n5-toucheng-suao", "國道5號", "freeway", "國道5號 頭城－宜蘭－羅東－蘇澳", "Freeway 5 Toucheng–Yilan–Suao",
     [[24.8594, 121.8054], [24.7642, 121.7814], [24.6754, 121.7924], [24.6142, 121.8294]]),
    ("n6-wufeng-puli", "國道6號", "freeway", "國道6號 霧峰－國姓隧道群－埔里", "Freeway 6 Wufeng–Guoxing–Puli",
     [[24.0518, 120.6844], [24.0184, 120.7854], [24.0124, 120.8924], [23.9724, 120.9854]]),
    ("n8-tainan-xinhua", "國道8號", "freeway", "國道8號 台南安南－新市－新化", "Freeway 8 Annan–Xinshi–Xinhua",
     [[23.0684, 120.1684], [23.0764, 120.2642], [23.0584, 120.3354]]),
    ("n10-zuoying-qishan", "國道10號", "freeway", "國道10號 左營－燕巢－旗山", "Freeway 10 Zuoying–Yanchao–Qishan",
     [[22.6854, 120.3104], [22.7354, 120.3542], [22.8424, 120.4784]]),

    # 省道快速公路 (13)
    ("t61-north", "台61線", "expressway", "台61線 西濱快速北段 (八里－香山)", "Prov. 61 West Coast Expwy North",
     [[25.1582, 121.4042], [25.1042, 121.2584], [25.0084, 121.0584], [24.8482, 120.9294], [24.7492, 120.9094]]),
    ("t61-central", "台61線", "expressway", "台61線 西濱快速中段 (通霄－鹿港－東石)", "Prov. 61 West Coast Expwy Central",
     [[24.4824, 120.6654], [24.2524, 120.5142], [24.0584, 120.3984], [23.8124, 120.2894], [23.4524, 120.1514]]),
    ("t61-south", "台61線", "expressway", "台61線 西濱快速南段 (布袋－七股)", "Prov. 61 West Coast Expwy South",
     [[23.3824, 120.1654], [23.2242, 120.1184], [23.0924, 120.0884]]),
    ("t62-wanrui", "台62線", "expressway", "台62線 萬瑞快速公路 (萬里－瑞芳)", "Prov. 62 Wanli–Ruifang Expwy",
     [[25.1714, 121.6942], [25.1184, 121.7484], [25.1064, 121.8142]]),
    ("t64-bali-xindian", "台64線", "expressway", "台64線 八里－三重－中和－新店", "Prov. 64 Bali–Zhonghe–Xindian Expwy",
     [[25.1564, 121.3942], [25.0842, 121.4542], [25.0242, 121.4684], [24.9884, 121.5224]]),
    ("t65-wugu-tucheng", "台65線", "expressway", "台65線 五股－新莊－板橋－土城", "Prov. 65 Wugu–Banqiao–Tucheng Expwy",
     [[25.0784, 121.4384], [25.0342, 121.4484], [24.9964, 121.4484], [24.9624, 121.4314]]),
    ("t66-guanyin-daxi", "台66線", "expressway", "台66線 觀音－平鎮－大溪", "Prov. 66 Guanyin–Pingzhen–Daxi Expwy",
     [[25.0364, 121.0842], [24.9484, 121.1842], [24.8964, 121.2684]]),
    ("t68-nanliao-zhudong", "台68線", "expressway", "台68線 南寮－竹北－竹東", "Prov. 68 Nanliao–Zhudong Expwy",
     [[24.8482, 120.9294], [24.8184, 120.9854], [24.7564, 121.0842]]),
    ("t74-taichung-north", "台74線", "expressway", "台74線 台中快官－潭子－太原", "Prov. 74 Taichung Ring North",
     [[24.0864, 120.5924], [24.1842, 120.6354], [24.2224, 120.7084], [24.1642, 120.7354]]),
    ("t74-taichung-south", "台74線", "expressway", "台74線 台中太原－大里－霧峰", "Prov. 74 Taichung Ring South",
     [[24.1642, 120.7354], [24.1124, 120.7154], [24.0518, 120.6844]]),
    ("t76-baguashan-tunnel", "台76線", "tunnel", "台76線 八卦山隧道 & 員林東西向", "Baguashan Tunnel (Prov. 76)",
     [[23.9684, 120.4354], [23.9564, 120.5684], [23.9724, 120.6742]]),
    ("t86-tainan-guanmiao", "台86線", "expressway", "台86線 台南黃金海岸－歸仁－關廟", "Prov. 86 Tainan–Guanmiao Expwy",
     [[22.9264, 120.1784], [22.9364, 120.2524], [22.9482, 120.3354]]),
    ("t88-kaohsiung-chaozhou", "台88線", "expressway", "台88線 高雄五甲－大寮－潮州", "Prov. 88 Kaohsiung–Chaozhou Expwy",
     [[22.5924, 120.3424], [22.5842, 120.4384], [22.5624, 120.5324]]),

    # 山海重大走廊、隧道與跨海大橋 (13)
    ("t9-suhua-gai", "台9線 蘇花改", "tunnel", "台9線 蘇花改 (東澳/觀音/谷風/中仁隧道)", "Suhua Highway Improvement (Prov. 9)",
     [[24.5964, 121.8494], [24.5184, 121.8324], [24.4624, 121.8054], [24.3042, 121.7484], [24.1784, 121.6624]]),
    ("t9-huadong-valley", "台9線 縱谷", "scenic", "台9線 花東縱谷幹線 (花蓮－玉里－台東)", "Huadong Valley Corridor (Prov. 9)",
     [[23.9824, 121.6014], [23.7484, 121.4524], [23.3324, 121.3184], [22.7964, 121.1244]]),
    ("t9-nanhui-caopu", "台9線 南迴改", "tunnel", "台9線 南迴改 & 草埔森永隧道 (太麻里－楓港)", "South-Link Tunnel & Hwy (Prov. 9)",
     [[22.6124, 121.0054], [22.3464, 120.8924], [22.2264, 120.8084], [22.1924, 120.6924]]),
    ("t11-east-coast", "台11線", "scenic", "台11線 花東海岸公路 (花蓮－成功－台東)", "East Coast Highway (Prov. 11)",
     [[23.9324, 121.5942], [23.5984, 121.5224], [23.1024, 121.3804], [22.7624, 121.1584]]),
    ("t8-taroko-gorge", "台8線 中橫", "scenic", "台8線 中橫公路太魯閣段 (太魯閣－天祥－大禹嶺)", "Central Cross-Island Hwy (Taroko)",
     [[24.1584, 121.6224], [24.1824, 121.4954], [24.1784, 121.3124]]),
    ("t14a-hehuanshan", "台14甲線", "scenic", "台14甲線 合歡山武嶺景觀公路 (清境－武嶺－大禹嶺)", "Hehuanshan Wuling Alpine Hwy (Prov. 14A)",
     [[24.0564, 121.1624], [24.1372, 121.2752], [24.1784, 121.3124]]),
    ("t2-north-coast", "台2線", "scenic", "台2線 北海岸暨東北角 (淡水－金山－基隆－福隆)", "North & NE Coast Hwy (Prov. 2)",
     [[25.1742, 121.4424], [25.2964, 121.5384], [25.2224, 121.6384], [25.1342, 121.7442], [25.0164, 121.9464]]),
    ("t26-kenting", "台26線", "scenic", "台26線 屏東楓港－恆春－墾丁南灣", "Kenting Peninsula Hwy (Prov. 26)",
     [[22.1924, 120.6924], [22.0042, 120.7464], [21.9464, 120.7984]]),
    ("bridge-guandu", "台15線 關渡橋", "bridge", "關渡大橋 (淡水河口八里－關渡)", "Guandu Bridge",
     [[25.1324, 121.4542], [25.1258, 121.4584], [25.1204, 121.4642]]),
    ("bridge-kaoping", "國3 斜張橋", "bridge", "高屏溪斜張橋 (國道3號 嶺口－九如)", "Kaoping Cable-Stayed Bridge",
     [[22.7784, 120.4364], [22.7624, 120.4524], [22.7484, 120.4684]]),
    ("bridge-xiluo", "台1線 西螺橋", "bridge", "西螺大橋 & 濁水溪走廊 (彰化溪州－雲林西螺)", "Xiluo Bridge Corridor",
     [[23.8284, 120.4924], [23.8064, 120.4964]]),
    ("bridge-penghu", "縣203 跨海大橋", "bridge", "澎湖跨海大橋 (白沙－西嶼 2.49km)", "Penghu Cross-Sea Bridge",
     [[23.6538, 119.5468], [23.6438, 119.5284]]),
    ("bridge-kinmen", "金門大橋", "bridge", "金門大橋 (金寧湖下－烈嶼后頭 5.4km)", "Kinmen Bridge",
     [[24.4488, 118.2994], [24.4394, 118.2554]]),
]


def query_osrm(waypoints, ctx):
    coords_str = ";".join(f"{lng:.5f},{lat:.5f}" for lat, lng in waypoints)
    url = f"https://router.project-osrm.org/route/v1/driving/{coords_str}?overview=full&geometries=geojson"
    req = urllib.request.Request(url, headers={"User-Agent": "TW-InfoMap-Pro/1.0"})
    with urllib.request.urlopen(req, timeout=12, context=ctx) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    routes = data.get("routes") or []
    if not routes:
        return None
    geom = routes[0].get("geometry") or {}
    coords = geom.get("coordinates") or []
    if len(coords) < 2:
        return None
    # Downsample slightly if ultra-dense (> 220 pts) to keep JSON snappy
    if len(coords) > 220:
        step = max(1, len(coords) // 180)
        sampled = coords[::step]
        if sampled[-1] != coords[-1]:
            sampled.append(coords[-1])
        coords = sampled
    return [[round(pt[1], 5), round(pt[0], 5)] for pt in coords]


def main():
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE

    segments = []
    osrm_ok = 0
    for idx, (cid, rnum, cat, zh, en, wps) in enumerate(CORRIDORS):
        line = None
        for attempt in range(2):
            try:
                line = query_osrm(wps, ctx)
                if line:
                    osrm_ok += 1
                    break
            except Exception as e:
                if attempt == 0:
                    time.sleep(0.4)
                else:
                    print(f"WARN OSRM fallback for {cid}: {e}")
        if not line:
            line = [[round(lat, 5), round(lng, 5)] for lat, lng in wps]
        segments.append(
            {
                "id": cid,
                "routeNum": rnum,
                "cat": cat,
                "zh": zh,
                "en": en,
                "pointCount": len(line),
                "lines": [line],
            }
        )
        if idx % 6 == 5:
            time.sleep(0.2)

    payload = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "count": len(segments),
        "osrmAligned": osrm_ok,
        "segments": segments,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    print(
        f"Wrote {len(segments)} highway/tunnel/bridge segments ({osrm_ok} OSRM-aligned) "
        f"to {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes)"
    )


if __name__ == "__main__":
    main()
