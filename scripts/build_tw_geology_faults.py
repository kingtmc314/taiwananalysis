#!/usr/bin/env python3
"""
Build official Taiwan GeoJSON datasets for TW InfoMap Pro:
  1. public/data/tw-faults.geojson  - All 36 official GSMMA active faults enriched with TEM PSHA2020 parameters & 20/30/50-yr probabilities
  2. public/data/tw-geology.geojson - Official GSMMA 1:250,000 Taiwan Geological Map (Stratum25) simplified & classified into 8 rock groups

Sources:
  - Economic Ministry Geological Survey & Mining Management Agency (GSMMA / GeologyCloud):
    https://www.geologycloud.tw/data/zh-tw/ActiveFault?area=&classify=&all=true
    https://www.geologycloud.tw/data/zh-tw/Stratum25?area=&classify=&all=true
    https://fault.gsmma.gov.tw/About/Fault_map (2021 update, Oct 2025 unified policy revision)
  - Taiwan Earthquake Model (TEM PSHA2020):
    https://tem.tw/TEM2020/
    Chan, C. H. et al. (2020), Earthquake Spectra, 36(1_suppl), 137-159.
    Shyu, J. B. H. et al. (2020), TAO, 31(4), 469-478.
"""

import argparse
import http.cookiejar
import json
import math
import os
import ssl
import sys
import time
import urllib.request
from collections import Counter, defaultdict

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")

GEOLOGY_SEED_URL = "https://www.geologycloud.tw/geohome/DataService"
GEOLOGY_REFERER = "https://www.geologycloud.tw/map/ActiveFault/zh-tw"
ACTIVE_FAULT_URL = "https://www.geologycloud.tw/data/zh-tw/ActiveFault?area=&classify=&all=true"
STRATUM25_URL = "https://www.geologycloud.tw/data/zh-tw/Stratum25?area=&classify=&all=true"

# Authoritative metadata for all 36 GSMMA official active faults (2021 edition / 2025-10 unified revision)
# + official TEM PSHA2020 fault parameters & 20/30/50-year rupture probabilities.
FAULTS_META = [
    {
        "faultNo": 1,
        "id": "F01",
        "nameZh": "山腳斷層",
        "nameEn": "Shanchiao Fault",
        "region": "north",
        "counties": ["tpe", "ntpc"],
        "countiesZh": "台北市・新北市",
        "faultTypeZh": "正斷層",
        "faultTypeCode": "N",
        "lengthKm": 53.1,
        "isNew2021": False,
        "temId": "01",
        "temSystemZh": "山腳斷層",
        "mw": 7.0,
        "slipRateMmYr": 1.66,
        "recurrenceYr": 780,
        "probModel": "Poisson",
        "prob20": 3.0,
        "prob30": 4.0,
        "prob50": 6.0,
        "prob20Label": "3%",
        "prob30Label": "4%",
        "prob50Label": "6%",
        "lastRuptureZh": "距今數百年（史前大地震；1694 康熙台北湖相關討論）",
        "summaryZh": "位於台北盆地西緣與大屯火山群之間的正斷層，南起樹林經新莊、泰山、五股、北投、金山延伸至東北外海，切穿更新世與全新世沉積物。",
        "probNoteZh": "北台灣唯一單一潛在規模達 Mw 7.0 的陸域活動斷層，加上台北盆地沖積層放大效應，為大台北首要防災關注構造。",
    },
    {
        "faultNo": 2,
        "id": "F02",
        "nameZh": "湖口斷層",
        "nameEn": "Hukou Fault",
        "region": "north",
        "counties": ["tyn", "hsq"],
        "countiesZh": "桃園市・新竹縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 25.6,
        "isNew2021": False,
        "temId": "04",
        "temSystemZh": "湖口斷層",
        "mw": 6.8,
        "slipRateMmYr": 0.46,
        "recurrenceYr": 2520,
        "probModel": "Poisson",
        "prob20": 1.0,
        "prob30": 1.0,
        "prob50": 2.0,
        "prob20Label": "1%",
        "prob30Label": "1%",
        "prob50Label": "2%",
        "lastRuptureZh": "更新世晚期以來活動（古地震槽溝曾見錯移證據）",
        "summaryZh": "呈東西至東北東走向之逆移斷層，東起桃園龍潭／平鎮西北緣，經楊梅、湖口延伸至新竹新豐沿海台地。",
        "probNoteZh": "鄰近楊梅、湖口工業區與桃園台地群，再現週期較長，單獨破裂未來 50 年機率約 2%。",
    },
    {
        "faultNo": 3,
        "id": "F03",
        "nameZh": "新竹斷層",
        "nameEn": "Hsinchu Fault",
        "region": "north",
        "counties": ["hsz", "hsq"],
        "countiesZh": "新竹市・新竹縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 14.5,
        "isNew2021": False,
        "temId": "06",
        "temSystemZh": "新竹斷層",
        "mw": 6.4,
        "slipRateMmYr": 0.40,
        "recurrenceYr": None,
        "probModel": "Poisson",
        "prob20": 2.0,
        "prob30": 3.0,
        "prob50": 2.0,
        "prob20Label": "2%",
        "prob30Label": "3%",
        "prob50Label": "2%",
        "lastRuptureZh": "更新世晚期錯移階地堆積物",
        "summaryZh": "西起新竹香山、經新竹市區南側至竹東一帶，呈東西走向南傾逆斷層，已公告為活動斷層地質敏感區（F0005）。",
        "probNoteZh": "與新竹前緣構造聯合破裂（Mw 6.7）50 年機率 3%（TEM PSHA2020 聯合破裂滑移分配使 50 年單獨機率略為 2%）。",
    },
    {
        "faultNo": 4,
        "id": "F04",
        "nameZh": "新城斷層",
        "nameEn": "Hsincheng Fault",
        "region": "north",
        "counties": ["hsq", "hsz", "mia"],
        "countiesZh": "新竹縣・新竹市・苗栗縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 28.5,
        "isNew2021": False,
        "temId": "07",
        "temSystemZh": "新城斷層",
        "mw": 6.9,
        "slipRateMmYr": 1.12,
        "recurrenceYr": 1170,
        "probModel": "Poisson",
        "prob20": 2.0,
        "prob30": 3.0,
        "prob50": 4.0,
        "prob20Label": "2%",
        "prob30Label": "3%",
        "prob50Label": "4%",
        "lastRuptureZh": "更新世晚期－全新世曾多次活動（F0004 地質敏感區）",
        "summaryZh": "南起苗栗頭份，經寶山、新竹科學園區鄰近丘陵、竹東至關西一帶，為向西北逆衝之重要活動斷層。",
        "probNoteZh": "緊鄰新竹科學園區及竹北－頭份都會帶，預估特徵地震規模可達 Mw 6.9。",
    },
    {
        "faultNo": 5,
        "id": "F05",
        "nameZh": "獅潭斷層",
        "nameEn": "Shihtan Fault",
        "region": "central",
        "counties": ["mia"],
        "countiesZh": "苗栗縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 30.7,
        "isNew2021": False,
        "temId": "13",
        "temSystemZh": "獅潭斷層",
        "mw": 6.6,
        "slipRateMmYr": 1.38,
        "recurrenceYr": None,
        "probModel": "BPT",
        "prob20": 0.5,
        "prob30": 0.5,
        "prob50": 0.5,
        "prob20Label": "<1%",
        "prob30Label": "<1%",
        "prob50Label": "<1%",
        "lastRuptureZh": "1935 年新竹－台中（關刀山）大地震地表破裂",
        "summaryZh": "位於苗栗三灣、獅潭至大湖一帶，為 1935 年地震北段地表斷層（又稱紙湖斷層），呈北北東走向向西逆衝。",
        "probNoteZh": "採 BPT 布朗過程時間依賴模型計算；因 1935 年甫釋放應變能量，未來 50 年再破裂機率低於 1%。",
    },
    {
        "faultNo": 6,
        "id": "F06",
        "nameZh": "三義斷層",
        "nameEn": "Sanyi Fault",
        "region": "central",
        "counties": ["mia", "txg"],
        "countiesZh": "苗栗縣・台中市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 29.8,
        "isNew2021": False,
        "temId": "14",
        "temSystemZh": "三義斷層",
        "mw": 7.0,
        "slipRateMmYr": 0.85,
        "recurrenceYr": 1710,
        "probModel": "Poisson",
        "prob20": 1.0,
        "prob30": 5.0,
        "prob50": 3.0,
        "prob20Label": "1%",
        "prob30Label": "5%",
        "prob50Label": "3%",
        "lastRuptureZh": "更新世晚期錯移階地堆積物（具全新世活動證據）",
        "summaryZh": "北起苗栗大湖經銅鑼、三義（含三義斷層分支段）跨大安溪南延至台中后里、豐原北緣，北側緊接車籠埔斷層北端。",
        "probNoteZh": "依 TEM PSHA2020 官方 20/30/50 年孕震構造機率圖數值收錄（含支斷層幾何）。",
    },
    {
        "faultNo": 7,
        "id": "F07",
        "nameZh": "大甲斷層",
        "nameEn": "Tachia Fault",
        "region": "central",
        "counties": ["txg"],
        "countiesZh": "台中市",
        "faultTypeZh": "逆移斷層（盲斷層）",
        "faultTypeCode": "R",
        "lengthKm": 6.0,
        "isNew2021": False,
        "temId": "16",
        "temSystemZh": "彰化斷層系統（含大甲－鐵砧山－彰化）",
        "mw": 7.6,
        "slipRateMmYr": 1.87,
        "recurrenceYr": 1260,
        "probModel": "BPT",
        "prob20": 2.0,
        "prob30": 3.0,
        "prob50": 5.0,
        "prob20Label": "2%",
        "prob30Label": "3%",
        "prob50Label": "5%",
        "lastRuptureZh": "更新世晚期造成后里台地西緣撓曲變形",
        "summaryZh": "位於台中市大甲區東緣至大甲溪北岸之逆移盲斷層，被近代沖積層掩覆，往南與清水、大肚台地西緣構造相連。",
        "probNoteZh": "TEM PSHA2020 併入彰化斷層系統（TEM #16，全長 82.2 km，Mw 7.6）合併評估。",
    },
    {
        "faultNo": 8,
        "id": "F08",
        "nameZh": "鐵砧山斷層",
        "nameEn": "Tiehchenshan Fault",
        "region": "central",
        "counties": ["txg"],
        "countiesZh": "台中市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 13.0,
        "isNew2021": False,
        "temId": "16",
        "temSystemZh": "彰化斷層系統（含大甲－鐵砧山－彰化）",
        "mw": 7.6,
        "slipRateMmYr": 1.87,
        "recurrenceYr": 1260,
        "probModel": "BPT",
        "prob20": 2.0,
        "prob30": 3.0,
        "prob50": 5.0,
        "prob20Label": "2%",
        "prob30Label": "3%",
        "prob50Label": "5%",
        "lastRuptureZh": "更新世晚期錯移階地堆積層",
        "summaryZh": "呈北北東走向，由台中外埔鐵砧山北緣經大甲東南側向南延伸至沙鹿附近，又稱大甲東斷層。",
        "probNoteZh": "TEM PSHA2020 併入彰化斷層系統（TEM #16，Mw 7.6）合併評估。",
    },
    {
        "faultNo": 9,
        "id": "F09",
        "nameZh": "屯子腳斷層",
        "nameEn": "Tuntzuchiao Fault",
        "region": "central",
        "counties": ["txg", "mia"],
        "countiesZh": "台中市・苗栗縣",
        "faultTypeZh": "右移斷層",
        "faultTypeCode": "SS",
        "lengthKm": 27.0,
        "isNew2021": False,
        "temId": "15",
        "temSystemZh": "屯子腳斷層",
        "mw": 6.6,
        "slipRateMmYr": 0.50,
        "recurrenceYr": 1880,
        "probModel": "BPT",
        "prob20": 0.5,
        "prob30": 0.5,
        "prob50": 0.5,
        "prob20Label": "<1%",
        "prob30Label": "<1%",
        "prob50Label": "<1%",
        "lastRuptureZh": "1935 年新竹－台中（關刀山）大地震右移地表破裂",
        "summaryZh": "橫跨大安溪、后里台地與大甲溪至台中清水、神岡一帶，呈東北－西南走向右移斷層，為 1935 年大地震南段地表斷層。",
        "probNoteZh": "BPT 模型評估 50 年單獨機率 <1%；與獅潭斷層同時段複合破裂（Mw 6.8）50 年機率 <1%。",
    },
    {
        "faultNo": 10,
        "id": "F10",
        "nameZh": "彰化斷層",
        "nameEn": "Changhua Fault",
        "region": "central",
        "counties": ["txg", "cha", "nan", "yun"],
        "countiesZh": "台中市・彰化縣・南投縣・雲林縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 82.2,
        "isNew2021": False,
        "temId": "16",
        "temSystemZh": "彰化斷層系統",
        "mw": 7.6,
        "slipRateMmYr": 1.87,
        "recurrenceYr": 1260,
        "probModel": "BPT",
        "prob20": 2.0,
        "prob30": 3.0,
        "prob50": 5.0,
        "prob20Label": "2%",
        "prob30Label": "3%",
        "prob50Label": "5%",
        "lastRuptureZh": "距今約 170–600 年前活動紀錄（1848 年彰化地震相關討論）",
        "summaryZh": "位於八卦台地與大肚台地西緣，北起台中大甲經沙鹿、彰化、員林、社頭至田中、二水一帶，為中部西緣最長逆衝帶。",
        "probNoteZh": "緊鄰車籠埔斷層西側前緣；雖然 50 年機率為 5%，但其長期未全面錯移且潛在規模達 Mw 7.6，受高度監測。",
    },
    {
        "faultNo": 11,
        "id": "F11",
        "nameZh": "車籠埔斷層",
        "nameEn": "Chelungpu Fault",
        "region": "central",
        "counties": ["mia", "txg", "nan"],
        "countiesZh": "苗栗縣・台中市・南投縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 91.9,
        "isNew2021": False,
        "temId": "17",
        "temSystemZh": "車籠埔斷層",
        "mw": 7.6,
        "slipRateMmYr": 6.94,
        "recurrenceYr": 350,
        "probModel": "BPT",
        "prob20": 0.5,
        "prob30": 0.5,
        "prob50": 0.5,
        "prob20Label": "<1%",
        "prob30Label": "<1%",
        "prob50Label": "<1%",
        "lastRuptureZh": "1999 年 921 集集大地震（Mw 7.6，地表錯移達數公尺）",
        "summaryZh": "北起苗栗卓蘭經東勢、豐原、台中太平、霧峰、草屯、名間至竹山，1999 年錯移前曾列為第二類斷層，促成後來地調所取消一二類區分。",
        "probNoteZh": "採 BPT 時間依賴模型：因 1999 年剛發生全段大錯移（平均再現約 350 年），未來 50 年內再全段發震機率 <1%。",
    },
    {
        "faultNo": 12,
        "id": "F12",
        "nameZh": "大茅埔-雙冬斷層",
        "nameEn": "Tamaopu-Shuangtung Fault",
        "region": "central",
        "counties": ["txg", "nan"],
        "countiesZh": "台中市・南投縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 69.2,
        "isNew2021": False,
        "temId": "18",
        "temSystemZh": "大茅埔－雙冬斷層",
        "mw": 7.0,
        "slipRateMmYr": 1.06,
        "recurrenceYr": 1300,
        "probModel": "Poisson",
        "prob20": 2.0,
        "prob30": 2.0,
        "prob50": 4.0,
        "prob20Label": "2%",
        "prob30Label": "2%",
        "prob50Label": "4%",
        "lastRuptureZh": "更新世晚期錯移大肚溪、濁水溪流域階地層",
        "summaryZh": "位於車籠埔斷層東側山麓帶，北起台中和平經新社、太平東緣、南投國姓、雙冬、集集至鹿谷，全長約 69 公里。",
        "probNoteZh": "TEM PSHA2020 採泊松模型評估，未來 50 年發震機率約 4%，預估規模 Mw 7.0。",
    },
    {
        "faultNo": 13,
        "id": "F13",
        "nameZh": "初鄉斷層",
        "nameEn": "Chushiang Fault",
        "region": "central",
        "counties": ["nan"],
        "countiesZh": "南投縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 19.8,
        "isNew2021": True,
        "temId": "39",
        "temSystemZh": "初鄉構造（2021 正式納編活動斷層）",
        "mw": 6.0,
        "slipRateMmYr": 5.01,
        "recurrenceYr": 110,
        "probModel": "Poisson",
        "prob20": 17.0,
        "prob30": 24.0,
        "prob50": 37.0,
        "prob20Label": "17%",
        "prob30Label": "24%",
        "prob50Label": "37%",
        "lastRuptureZh": "截切距今約 13,585 年更新世晚期階地堆積層",
        "summaryZh": "2021 年新納入全國活動斷層圖之 3 條斷層之一，由南投中寮廣興向南經濁水溪、鹿谷至竹山附近併入車籠埔斷層。",
        "probNoteZh": "再現週期短（約 110 年）且滑移率高（約 5.0 mm/yr），TEM 評估未來 50 年發震機率達 37%（中台灣最高）。",
    },
    {
        "faultNo": 14,
        "id": "F14",
        "nameZh": "九芎坑斷層",
        "nameEn": "Chiuchiungkeng Fault",
        "region": "south",
        "counties": ["yun", "cyq"],
        "countiesZh": "雲林縣・嘉義縣",
        "faultTypeZh": "逆移斷層兼具右移性質",
        "faultTypeCode": "R/SS",
        "lengthKm": 33.6,
        "isNew2021": False,
        "temId": "19",
        "temSystemZh": "九芎坑斷層",
        "mw": 7.0,
        "slipRateMmYr": 4.66,
        "recurrenceYr": None,
        "probModel": "Poisson",
        "prob20": 7.0,
        "prob30": 10.0,
        "prob50": 16.0,
        "prob20Label": "7%",
        "prob30Label": "10%",
        "prob50Label": "16%",
        "lastRuptureZh": "全新世活動證據明顯",
        "summaryZh": "北起雲林古坑（濁水溪南岸）向南經嘉義梅山、竹崎、番路延伸至中埔一帶，為雲嘉山麓重要逆衝構造。",
        "probNoteZh": "滑移速率約 4.66 mm/yr，未來 50 年發震機率 16%，為雲嘉南地區地震潛勢重點構造。",
    },
    {
        "faultNo": 15,
        "id": "F15",
        "nameZh": "梅山斷層",
        "nameEn": "Meishan Fault",
        "region": "south",
        "counties": ["yun", "cyq"],
        "countiesZh": "雲林縣・嘉義縣",
        "faultTypeZh": "右移斷層",
        "faultTypeCode": "SS",
        "lengthKm": 25.2,
        "isNew2021": False,
        "temId": "20",
        "temSystemZh": "梅山斷層",
        "mw": 6.6,
        "slipRateMmYr": 2.51,
        "recurrenceYr": 350,
        "probModel": "BPT",
        "prob20": 1.0,
        "prob30": 1.0,
        "prob50": 0.8,
        "prob20Label": "1%",
        "prob30Label": "1%",
        "prob50Label": "<1%",
        "lastRuptureZh": "1906 年梅山大地震（Mw 6.6 / ML 7.1）",
        "summaryZh": "呈東北東走向右移斷層，由雲林古坑、梅山向西南延伸至嘉義大林、民雄，1906 年曾釀重大災情。",
        "probNoteZh": "採 BPT 模型與聯合破裂分配：單獨 50 年機率 <1%，若與嘉義前緣構造聯合破裂（Mw 7.2）50 年機率為 3%。",
    },
    {
        "faultNo": 16,
        "id": "F16",
        "nameZh": "大尖山斷層",
        "nameEn": "Tachienshan Fault",
        "region": "south",
        "counties": ["nan", "yun", "cyq"],
        "countiesZh": "南投縣・雲林縣・嘉義縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 25.0,
        "isNew2021": False,
        "temId": "19",
        "temSystemZh": "九芎坑－大尖山－觸口麓山系統",
        "mw": 7.0,
        "slipRateMmYr": 4.66,
        "recurrenceYr": None,
        "probModel": "Poisson",
        "prob20": 7.0,
        "prob30": 10.0,
        "prob50": 16.0,
        "prob20Label": "7%",
        "prob30Label": "10%",
        "prob50Label": "16%",
        "lastRuptureZh": "更新世晚期－全新世活動證據",
        "summaryZh": "呈東北走向，由南投竹山經雲林古坑草嶺延伸至嘉義梅山太平一帶，南端與水社寮、觸口斷層銜接。",
        "probNoteZh": "已公告為 F0008 活動斷層地質敏感區；在 TEM 模型與九芎坑構造合併為嘉南麓山逆衝系統評估。",
    },
    {
        "faultNo": 17,
        "id": "F17",
        "nameZh": "木屐寮斷層",
        "nameEn": "Muchiliao Fault",
        "region": "south",
        "counties": ["tnn"],
        "countiesZh": "台南市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 7.0,
        "isNew2021": False,
        "temId": "22",
        "temSystemZh": "木屐寮－六甲斷層系統（全長 26.4 km）",
        "mw": 6.9,
        "slipRateMmYr": 5.75,
        "recurrenceYr": 210,
        "probModel": "BPT",
        "prob20": 16.0,
        "prob30": 23.0,
        "prob50": 35.0,
        "prob20Label": "16%",
        "prob30Label": "23%",
        "prob50Label": "35%",
        "lastRuptureZh": "全新世沖積扇堆積物錯移",
        "summaryZh": "位於台南市白河區至東山區山麓沖積扇交界處，向南與六甲斷層串接，具全新世錯移證據。",
        "probNoteZh": "TEM PSHA2020 與六甲斷層合併以 BPT 模型評估，未來 50 年發震機率高達 35%（南台灣活動斷層最高）。",
    },
    {
        "faultNo": 18,
        "id": "F18",
        "nameZh": "六甲斷層",
        "nameEn": "Liuchia Fault",
        "region": "south",
        "counties": ["tnn"],
        "countiesZh": "台南市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 21.0,
        "isNew2021": False,
        "temId": "22",
        "temSystemZh": "木屐寮－六甲斷層系統（全長 26.4 km）",
        "mw": 6.9,
        "slipRateMmYr": 5.75,
        "recurrenceYr": 210,
        "probModel": "BPT",
        "prob20": 16.0,
        "prob30": 23.0,
        "prob50": 35.0,
        "prob20Label": "16%",
        "prob30Label": "23%",
        "prob50Label": "35%",
        "lastRuptureZh": "全新世晚期多次地表錯移紀錄",
        "summaryZh": "北起台南東山、柳營經六甲延伸至官田曾文溪北岸，地形崖顯著，為嘉義－台南平原東緣主要逆斷層。",
        "probNoteZh": "TEM PSHA2020 與木屐寮斷層合併評估，再現週期約 210 年，未來 50 年破裂機率達 35%。",
    },
    {
        "faultNo": 19,
        "id": "F19",
        "nameZh": "觸口斷層",
        "nameEn": "Chukou Fault",
        "region": "south",
        "counties": ["cyq", "tnn"],
        "countiesZh": "嘉義縣・台南市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 28.0,
        "isNew2021": False,
        "temId": "19",
        "temSystemZh": "嘉南麓山前緣逆衝系統",
        "mw": 7.0,
        "slipRateMmYr": 14.0,
        "recurrenceYr": None,
        "probModel": "Poisson",
        "prob20": 7.0,
        "prob30": 10.0,
        "prob50": 16.0,
        "prob20Label": "7%",
        "prob30Label": "10%",
        "prob50Label": "16%",
        "lastRuptureZh": "大地測量顯示上下盤水平短縮速率約 13–18 mm/yr",
        "summaryZh": "北起嘉義竹崎向南經番路觸口至台南白河關子嶺一帶，全長約 28 公里，斷層帶寬度逾百公尺。",
        "probNoteZh": "GSMMA 長期層位滑移速率達約 14 mm/yr；地震潛勢參照 TEM 嘉南麓山帶九芎坑－觸口系統（50年約 16%）。",
    },
    {
        "faultNo": 20,
        "id": "F20",
        "nameZh": "口宵里斷層",
        "nameEn": "Kouhsiaoli Fault",
        "region": "south",
        "counties": ["tnn"],
        "countiesZh": "台南市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 21.0,
        "isNew2021": True,
        "temId": None,
        "temSystemZh": "2021 新增（尚未單獨列入 TEM2020）",
        "mw": None,
        "slipRateMmYr": None,
        "recurrenceYr": None,
        "probModel": "unmodeled",
        "prob20": None,
        "prob30": None,
        "prob50": None,
        "prob20Label": "待納入",
        "prob30Label": "待納入",
        "prob50Label": "待納入",
        "lastRuptureZh": "經地質鑽井確認距今十萬年內（更新世晚期）曾經活動",
        "summaryZh": "2021 年新納入全國活動斷層圖之一，呈北北東走向西傾逆斷層，北起台南楠西區，經玉井盆地延伸至左鎮附近，長約 21 公里。",
        "probNoteZh": "因於 TEM PSHA2020 論文發表後才於 2021 年正式新增編列，尚未單獨載於 44 條機率表中；鄰近 TEM 中洲構造（50年 39%）。",
    },
    {
        "faultNo": 21,
        "id": "F21",
        "nameZh": "新化斷層",
        "nameEn": "Hsinhua Fault",
        "region": "south",
        "counties": ["tnn"],
        "countiesZh": "台南市",
        "faultTypeZh": "右移斷層",
        "faultTypeCode": "SS",
        "lengthKm": 14.8,
        "isNew2021": False,
        "temId": "24",
        "temSystemZh": "新化斷層",
        "mw": 6.4,
        "slipRateMmYr": 2.65,
        "recurrenceYr": 260,
        "probModel": "BPT",
        "prob20": 4.0,
        "prob30": 6.0,
        "prob50": 10.0,
        "prob20Label": "4%",
        "prob30Label": "6%",
        "prob50Label": "10%",
        "lastRuptureZh": "1946 年 12 月 5 日台南新化大地震（造成地表右移破裂）",
        "summaryZh": "東起台南左鎮，向西經新化至永康附近，呈東北東走向右移斷層，鄰近南部科學園區（已公告 F0006 敏感區）。",
        "probNoteZh": "1946 年曾錯移地表，採 BPT 模型評估未來 50 年單獨破裂機率約 10%。",
    },
    {
        "faultNo": 22,
        "id": "F22",
        "nameZh": "後甲里斷層",
        "nameEn": "Houchiali Fault",
        "region": "south",
        "counties": ["tnn"],
        "countiesZh": "台南市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 12.2,
        "isNew2021": False,
        "temId": "25",
        "temSystemZh": "後甲里斷層",
        "mw": 6.1,
        "slipRateMmYr": 7.07,
        "recurrenceYr": 90,
        "probModel": "Poisson",
        "prob20": 1.0,
        "prob30": 1.0,
        "prob50": 0.5,
        "prob20Label": "1%",
        "prob30Label": "1%",
        "prob50Label": "<1%",
        "lastRuptureZh": "台南台地東側長期垂直隆起證據（距今數千年內活動）",
        "summaryZh": "貫穿台南都會區核心（永康、東區、仁德）形成台南台地東緣地形崖，潛在地震影響高度都會人口密度區。",
        "probNoteZh": "50 年機率圖採聯合破裂滑移分配，單獨機率為 <1%；若與台南前緣構造聯合破裂（Mw 7.3）50 年機率 2%。",
    },
    {
        "faultNo": 23,
        "id": "F23",
        "nameZh": "左鎮斷層",
        "nameEn": "Tsochen Fault",
        "region": "south",
        "counties": ["tnn"],
        "countiesZh": "台南市",
        "faultTypeZh": "左移斷層",
        "faultTypeCode": "SS",
        "lengthKm": 10.0,
        "isNew2021": False,
        "temId": None,
        "temSystemZh": "未單獨建立 TEM2020 孕震構造參數",
        "mw": None,
        "slipRateMmYr": None,
        "recurrenceYr": None,
        "probModel": "unmodeled",
        "prob20": None,
        "prob30": None,
        "prob50": None,
        "prob20Label": "未單獨建模",
        "prob30Label": "未單獨建模",
        "prob50Label": "未單獨建模",
        "lastRuptureZh": "截切更新世晚期地層與高階河階面",
        "summaryZh": "呈西北走向之左移斷層，位於台南市山上區新庄經左鎮至南化心仔寮附近，全長約 10 公里。",
        "probNoteZh": "未單獨列入 TEM PSHA2020 構造機率；同區鄰近新化斷層（50年 10%）與龍船構造（Mw 6.6，50年 9%）。",
    },
    {
        "faultNo": 24,
        "id": "F24",
        "nameZh": "小崗山斷層",
        "nameEn": "Hsiaokangshan Fault",
        "region": "south",
        "counties": ["khh"],
        "countiesZh": "高雄市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 11.1,
        "isNew2021": False,
        "temId": "27",
        "temSystemZh": "小崗山斷層",
        "mw": 6.3,
        "slipRateMmYr": 1.78,
        "recurrenceYr": 420,
        "probModel": "Poisson",
        "prob20": 5.0,
        "prob30": 7.0,
        "prob50": 11.0,
        "prob20Label": "5%",
        "prob30Label": "7%",
        "prob50Label": "11%",
        "lastRuptureZh": "截切更新世晚期－全新世紅土台地堆積層",
        "summaryZh": "位於高雄阿蓮、岡山與大岡山、小崗山石灰岩山塊西側山麓交界，為向西逆衝斷層。",
        "probNoteZh": "鄰近北高雄科學園區與岡山－路竹廊帶，TEM PSHA2020 評估未來 50 年發震機率約 11%。",
    },
    {
        "faultNo": 25,
        "id": "F25",
        "nameZh": "車瓜林斷層",
        "nameEn": "Chekualin Fault",
        "region": "south",
        "counties": ["khh"],
        "countiesZh": "高雄市",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 25.0,
        "isNew2021": True,
        "temId": None,
        "temSystemZh": "2021 新增（尚未單獨列入 TEM2020）",
        "mw": None,
        "slipRateMmYr": None,
        "recurrenceYr": None,
        "probModel": "unmodeled",
        "prob20": None,
        "prob30": None,
        "prob50": None,
        "prob20Label": "待納入",
        "prob30Label": "待納入",
        "prob50Label": "待納入",
        "lastRuptureZh": "排鑽定年顯示距今約 7,500 年以內曾經活動",
        "summaryZh": "2021 年新納入全國活動斷層圖之一，由高雄內門區向南經燕巢延伸至橋頭東側，長約 25 公里，斷層帶寬度約 30–130 公尺。",
        "probNoteZh": "位於橋頭科學園區與燕巢鄰近地帶，於 TEM2020 論文後新增；鄰近 TEM #42 龍船構造（50年 9%）與右昌構造（50年 9%）。",
    },
    {
        "faultNo": 26,
        "id": "F26",
        "nameZh": "旗山斷層",
        "nameEn": "Chishan Fault",
        "region": "south",
        "counties": ["khh"],
        "countiesZh": "高雄市",
        "faultTypeZh": "逆移斷層兼具左移分量",
        "faultTypeCode": "SS/R",
        "lengthKm": 40.0,
        "isNew2021": False,
        "temId": "26",
        "temSystemZh": "旗山斷層",
        "mw": 6.7,
        "slipRateMmYr": 1.10,
        "recurrenceYr": 880,
        "probModel": "Poisson",
        "prob20": 2.0,
        "prob30": 3.0,
        "prob50": 6.0,
        "prob20Label": "2%",
        "prob30Label": "3%",
        "prob50Label": "6%",
        "lastRuptureZh": "距今約 7,189 年以內曾經活動（截切全新世沖積層）",
        "summaryZh": "起自高雄杉林、旗山，經田寮、燕巢泥岩惡地南下至大社一帶，全長約 40 公里（已公告 F0003 地質敏感區）。",
        "probNoteZh": "未來 50 年單獨發震機率約 6%，預估規模 Mw 6.7。",
    },
    {
        "faultNo": 27,
        "id": "F27",
        "nameZh": "潮州斷層",
        "nameEn": "Chaochou Fault",
        "region": "south",
        "counties": ["khh", "pif"],
        "countiesZh": "高雄市・屏東縣",
        "faultTypeZh": "左移斷層兼具逆移性質",
        "faultTypeCode": "SS/R",
        "lengthKm": 99.3,
        "isNew2021": False,
        "temId": "29",
        "temSystemZh": "潮州斷層",
        "mw": 7.1,
        "slipRateMmYr": 0.98,
        "recurrenceYr": 1650,
        "probModel": "Poisson",
        "prob20": 2.0,
        "prob30": 4.0,
        "prob50": 1.0,
        "prob20Label": "2%",
        "prob30Label": "4%",
        "prob50Label": "1%",
        "lastRuptureZh": "更新世晚期使屏東沖積扇礫石層產生撓曲變形",
        "summaryZh": "北起高雄六龜寶來，向南沿中央山脈西緣與屏東平原東界延伸至枋寮、枋山，全長近 100 公里，為台灣西部最長斷層之一。",
        "probNoteZh": "50 年機率受潮州＋恆春聯合破裂滑移分配（Mw 7.2，50年 4%）影響，單獨計算為 1%。",
    },
    {
        "faultNo": 28,
        "id": "F28",
        "nameZh": "恆春斷層",
        "nameEn": "Hengchun Fault",
        "region": "south",
        "counties": ["pif"],
        "countiesZh": "屏東縣",
        "faultTypeZh": "逆移斷層兼具左移性質",
        "faultTypeCode": "SS/R",
        "lengthKm": 41.9,
        "isNew2021": False,
        "temId": "30",
        "temSystemZh": "恆春斷層",
        "mw": 6.9,
        "slipRateMmYr": 6.15,
        "recurrenceYr": 200,
        "probModel": "Poisson",
        "prob20": 6.0,
        "prob30": 9.0,
        "prob50": 10.0,
        "prob20Label": "6%",
        "prob30Label": "9%",
        "prob50Label": "10%",
        "lastRuptureZh": "更新世晚期－全新世造成恆春西台地持續抬升",
        "summaryZh": "位於屏東恆春縱谷東緣，北起車城海口向南經恆春鎮區、南灣並繼續向南方海域延伸。",
        "probNoteZh": "單獨 50 年機率為 10%；鄰近 TEM #31 恆春離岸構造 50 年機率更達 19%。",
    },
    {
        "faultNo": 29,
        "id": "F29",
        "nameZh": "米崙斷層",
        "nameEn": "Milun Fault",
        "region": "east",
        "counties": ["hua"],
        "countiesZh": "花蓮縣",
        "faultTypeZh": "左移斷層兼具逆移性質",
        "faultTypeCode": "SS/R",
        "lengthKm": 32.6,
        "isNew2021": False,
        "temId": "32",
        "temSystemZh": "米崙斷層",
        "mw": 6.6,
        "slipRateMmYr": 10.15,
        "recurrenceYr": 80,
        "probModel": "BPT",
        "prob20": 57.0,
        "prob30": 72.0,
        "prob50": 88.0,
        "prob20Label": "57%",
        "prob30Label": "72%",
        "prob50Label": "88%",
        "lastRuptureZh": "1951 年花蓮地震（M 7.3）、2018 年 0206 花蓮地震（ML 6.2）部分觸發錯移",
        "summaryZh": "位於花蓮市東方與新城、七星潭海岸之間並向東北外海延伸，是台灣東部板塊隱沒與碰撞前緣活動性最頻繁之斷層。",
        "probNoteZh": "TEM PSHA2020 以 1951 年全段破裂紀錄與 ~80 年平均再現週期套用 BPT 模型評估，未來 50 年發震機率達 88%（全臺最高）。",
    },
    {
        "faultNo": 30,
        "id": "F30",
        "nameZh": "嶺頂斷層",
        "nameEn": "Lingting Fault",
        "region": "east",
        "counties": ["hua"],
        "countiesZh": "花蓮縣",
        "faultTypeZh": "逆移斷層兼具左移性質",
        "faultTypeCode": "R/SS",
        "lengthKm": 30.0,
        "isNew2021": False,
        "temId": "33",
        "temSystemZh": "花東縱谷斷層系統北段（TEM #33）",
        "mw": 7.5,
        "slipRateMmYr": 11.35,
        "recurrenceYr": 200,
        "probModel": "BPT",
        "prob20": 25.0,
        "prob30": 34.0,
        "prob50": 28.0,
        "prob20Label": "25%",
        "prob30Label": "34%",
        "prob50Label": "28%",
        "lastRuptureZh": "1951 年花蓮－台東縱谷地震系列北段相關活動",
        "summaryZh": "位於花東縱谷北段東側海岸山脈西麓，北起花蓮鹽寮嶺頂向南經壽豐月眉延伸至光復一帶。",
        "probNoteZh": "屬 TEM #33 花東縱谷斷層系統（Mw 7.0–7.5，50 年含聯合滑移分配機率 28% / 30 年 34%）。",
    },
    {
        "faultNo": 31,
        "id": "F31",
        "nameZh": "瑞穗斷層",
        "nameEn": "Juisui Fault",
        "region": "east",
        "counties": ["hua"],
        "countiesZh": "花蓮縣",
        "faultTypeZh": "逆移斷層兼具左移分量",
        "faultTypeCode": "R/SS",
        "lengthKm": 35.0,
        "isNew2021": False,
        "temId": "33",
        "temSystemZh": "花東縱谷斷層系統中北段（TEM #33）",
        "mw": 7.5,
        "slipRateMmYr": 11.35,
        "recurrenceYr": 200,
        "probModel": "BPT",
        "prob20": 25.0,
        "prob30": 34.0,
        "prob50": 28.0,
        "prob20Label": "25%",
        "prob30Label": "34%",
        "prob50Label": "28%",
        "lastRuptureZh": "1951 年 11 月縱谷中部地震相關錯移",
        "summaryZh": "北起花蓮光復大富，向南經瑞穗舞鶴台地東緣至玉里春日一帶，構成花東縱谷中北段板塊縫合帶前緣。",
        "probNoteZh": "屬 TEM #33 花東縱谷斷層系統（板塊縫合高滑移速率帶，50 年機率 28%）。",
    },
    {
        "faultNo": 32,
        "id": "F32",
        "nameZh": "奇美斷層",
        "nameEn": "Chimei Fault",
        "region": "east",
        "counties": ["hua"],
        "countiesZh": "花蓮縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 22.0,
        "isNew2021": False,
        "temId": "33",
        "temSystemZh": "花東縱谷斷層系統海岸山脈支段（TEM #33）",
        "mw": 7.5,
        "slipRateMmYr": 11.35,
        "recurrenceYr": 200,
        "probModel": "BPT",
        "prob20": 25.0,
        "prob30": 34.0,
        "prob50": 28.0,
        "prob20Label": "25%",
        "prob30Label": "34%",
        "prob50Label": "28%",
        "lastRuptureZh": "更新世晚期將奇美層／大港口層推覆於高位階地之上",
        "summaryZh": "位於花蓮瑞穗與豐濱之間、橫切秀姑巒溪下游奇美峽谷，呈東北－西南走向，為海岸山脈內部主要逆斷層。",
        "probNoteZh": "歸屬 TEM #33 花東縱谷構造系統評估（未來 50 年機率 28%）。",
    },
    {
        "faultNo": 33,
        "id": "F33",
        "nameZh": "玉里斷層",
        "nameEn": "Yuli Fault",
        "region": "east",
        "counties": ["hua"],
        "countiesZh": "花蓮縣",
        "faultTypeZh": "左移斷層兼具逆移分量",
        "faultTypeCode": "SS/R",
        "lengthKm": 26.0,
        "isNew2021": False,
        "temId": "33",
        "temSystemZh": "花東縱谷斷層系統中段（TEM #33）",
        "mw": 7.5,
        "slipRateMmYr": 11.35,
        "recurrenceYr": 200,
        "probModel": "BPT",
        "prob20": 25.0,
        "prob30": 34.0,
        "prob50": 28.0,
        "prob20Label": "25%",
        "prob30Label": "34%",
        "prob50Label": "28%",
        "lastRuptureZh": "1951 年縱谷地震；2022 年 918 池上地震於大禹－長良里產生明顯地表破裂",
        "summaryZh": "位於花蓮瑞穗鄉瑞良至玉里鎮長良一帶，沿秀姑巒溪谷地西側延伸，具活躍左移兼東側逆抬位移特性。",
        "probNoteZh": "屬 TEM #33 花東縱谷斷層系統（50 年機率 28%）；近年大地測量仍監測持續顯著應變。",
    },
    {
        "faultNo": 34,
        "id": "F34",
        "nameZh": "池上斷層",
        "nameEn": "Chihshang Fault",
        "region": "east",
        "counties": ["hua", "ttt"],
        "countiesZh": "花蓮縣・台東縣",
        "faultTypeZh": "逆移斷層兼具左移性質",
        "faultTypeCode": "R/SS",
        "lengthKm": 33.0,
        "isNew2021": False,
        "temId": "33",
        "temSystemZh": "花東縱谷斷層系統南段（TEM #33）",
        "mw": 7.5,
        "slipRateMmYr": 11.35,
        "recurrenceYr": 200,
        "probModel": "BPT",
        "prob20": 25.0,
        "prob30": 34.0,
        "prob50": 28.0,
        "prob20Label": "25%",
        "prob30Label": "34%",
        "prob50Label": "28%",
        "lastRuptureZh": "1951 年台東地震、2003 年成功 M 6.8、2022 年 918 池上強震（具持續潛移）",
        "summaryZh": "花東縱谷縫合帶最具代表性的地表潛移斷層（大坡國小牆面年錯移數公分），北起花蓮富里經池上延伸至台東關山。",
        "probNoteZh": "屬 TEM #33 花東縱谷構造系統（F0002 地質敏感區，未來 50 年機率 28% / 30 年 34%）。",
    },
    {
        "faultNo": 35,
        "id": "F35",
        "nameZh": "鹿野斷層",
        "nameEn": "Luyeh Fault",
        "region": "east",
        "counties": ["ttt"],
        "countiesZh": "台東縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 19.6,
        "isNew2021": False,
        "temId": "35",
        "temSystemZh": "鹿野斷層",
        "mw": 6.2,
        "slipRateMmYr": 5.28,
        "recurrenceYr": 130,
        "probModel": "Poisson",
        "prob20": 2.0,
        "prob30": 4.0,
        "prob50": 0.5,
        "prob20Label": "2%",
        "prob30Label": "4%",
        "prob50Label": "<1%",
        "lastRuptureZh": "截切全新世河階堆積物（已公告 F0009 地質敏感區）",
        "summaryZh": "位於台東縱谷西側鹿野高台與卑南溪谷之間，北起鹿野南下經延平至卑南初鹿一帶，為向西或向東逆衝之山麓前緣構造。",
        "probNoteZh": "TEM 50 年模型中因與縱谷系統（35+33(N)，Mw 7.0，50年 5%）分配滑移速率，單獨破裂機率列為 <1%。",
    },
    {
        "faultNo": 36,
        "id": "F36",
        "nameZh": "利吉斷層",
        "nameEn": "Lichi Fault",
        "region": "east",
        "counties": ["ttt"],
        "countiesZh": "台東縣",
        "faultTypeZh": "逆移斷層",
        "faultTypeCode": "R",
        "lengthKm": 15.5,
        "isNew2021": False,
        "temId": "33",
        "temSystemZh": "花東縱谷斷層系統南端（TEM #33）",
        "mw": 7.5,
        "slipRateMmYr": 11.35,
        "recurrenceYr": 200,
        "probModel": "BPT",
        "prob20": 25.0,
        "prob30": 34.0,
        "prob50": 28.0,
        "prob20Label": "25%",
        "prob30Label": "34%",
        "prob50Label": "28%",
        "lastRuptureZh": "切穿卑南溪低位階地堆積（與縱谷南段共同吸收板塊碰撞應變）",
        "summaryZh": "位於花東縱谷最南端，北起台東鹿野鸞山南下經卑南利吉惡地直抵台東市東北郊海岸，為菲律賓海板塊碰撞前緣。",
        "probNoteZh": "TEM 評估併入縱谷斷層南段構造系統（未來 50 年系統發震機率 28%）。",
    },
]

FAULT_BY_NAME = {m["nameZh"]: m for m in FAULTS_META}

# Map all 45 Stratum25 Abbrev (+ ls Code disambiguation) into 8 clear lithology/epoch groups
def classify_geology_group(code, abbrev):
    ab = (abbrev or "").strip()
    cd = (code or "").strip()
    if ab in ("Q6", "Q5"):
        return "alluvium"
    if ab in ("Q1", "Q2", "Q3", "Q4"):
        return "terrace"
    if ab in ("P1", "P2", "PQs", "PQc", "PQp", "PQl") or (ab == "ls" and cd == "0101"):
        return "pliocene_pleistocene"
    if ab in ("My", "Mj", "Ms", "MPs", "MPc", "Mt") or ab == "ls":
        return "miocene_sed"
    if ab in ("Eh", "EO", "OM1", "OM2", "OM3", "Ml"):
        return "paleogene_slate"
    if ab in ("PM1", "PM2", "PM3", "PM4", "PM5"):
        return "metamorphic"
    if ab in ("α1", "α2", "α3", "α4", "β", "tu", "v", "γ"):
        return "volcanic"
    return "ophiolite"


_OPENER = None


def _get_session_opener():
    global _OPENER
    if _OPENER is not None:
        return _OPENER
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(
        urllib.request.HTTPSHandler(context=ctx),
        urllib.request.HTTPCookieProcessor(cj),
    )
    seed_req = urllib.request.Request(
        GEOLOGY_SEED_URL,
        headers={"User-Agent": "Mozilla/5.0"},
    )
    with opener.open(seed_req, timeout=20) as r:
        r.read()
    _OPENER = opener
    return _OPENER


def fetch_json_with_retry(url, cache_path=None):
    if cache_path and os.path.exists(cache_path) and os.path.getsize(cache_path) > 10000:
        with open(cache_path, "r", encoding="utf-8") as f:
            return json.load(f)

    last_err = None
    for attempt in range(3):
        try:
            opener = _get_session_opener()
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "Mozilla/5.0",
                    "Referer": GEOLOGY_REFERER,
                    "Accept": "application/json, text/plain, */*",
                },
            )
            with opener.open(req, timeout=45) as r:
                raw = r.read().decode("utf-8", errors="replace")
            data = json.loads(raw)
            if cache_path:
                os.makedirs(os.path.dirname(cache_path), exist_ok=True)
                with open(cache_path, "w", encoding="utf-8") as f:
                    f.write(raw)
            return data
        except Exception as exc:
            last_err = exc
            wait = 3 * (attempt + 1)
            print(f"Fetch retry {attempt+1}/3 failed ({exc}); sleeping {wait}s...", file=sys.stderr)
            time.sleep(wait)
    raise RuntimeError(f"Failed to download {url}: {last_err}")


def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, a)))


def perp_dist(pt, a, b):
    x, y = pt[0], pt[1]
    ax, ay = a[0], a[1]
    bx, by = b[0], b[1]
    dx, dy = bx - ax, by - ay
    denom = dx * dx + dy * dy
    if denom < 1e-16:
        return math.hypot(x - ax, y - ay)
    t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / denom))
    return math.hypot(x - (ax + t * dx), y - (ay + t * dy))


def douglas_peucker(pts, tol):
    if len(pts) <= 2:
        return pts
    # Iterative stack-based Douglas-Peucker to avoid deep recursion on complex rings
    keep = [False] * len(pts)
    keep[0] = True
    keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        start, end = stack.pop()
        if end - start <= 1:
            continue
        max_d = -1.0
        max_idx = -1
        a, b = pts[start], pts[end]
        for i in range(start + 1, end):
            d = perp_dist(pts[i], a, b)
            if d > max_d:
                max_d = d
                max_idx = i
        if max_d > tol and max_idx != -1:
            keep[max_idx] = True
            stack.append((start, max_idx))
            stack.append((max_idx, end))
    return [p for p, k in zip(pts, keep) if k]


def clean_linestring(coords, tol, decimals=5):
    pts = []
    for c in coords:
        if not isinstance(c, (list, tuple)) or len(c) < 2:
            continue
        lng, lat = float(c[0]), float(c[1])
        if not (math.isfinite(lng) and math.isfinite(lat)):
            continue
        if not pts or abs(pts[-1][0] - lng) > 1e-7 or abs(pts[-1][1] - lat) > 1e-7:
            pts.append((lng, lat))
    if len(pts) < 2:
        return None
    simp = douglas_peucker(pts, tol)
    if len(simp) < 2:
        simp = [pts[0], pts[-1]]
    out = [[round(p[0], decimals), round(p[1], decimals)] for p in simp]
    # Ensure at least 2 distinct points after rounding
    dedup = [out[0]]
    for p in out[1:]:
        if p[0] != dedup[-1][0] or p[1] != dedup[-1][1]:
            dedup.append(p)
    return dedup if len(dedup) >= 2 else out


def build_faults_geojson(raw_af):
    grouped_lines = defaultdict(list)
    for feat in raw_af.get("features", []):
        props = feat.get("properties") or {}
        raw_name = (props.get("Name") or "").strip()
        norm_name = raw_name.replace("大茅埔- 雙冬斷層", "大茅埔-雙冬斷層")
        if norm_name == "三義斷層之分支斷層":
            norm_name = "三義斷層"
        if norm_name not in FAULT_BY_NAME:
            raise ValueError(f"Unexpected fault name in ActiveFault data: {raw_name!r}")

        obs = (props.get("observe") or "").strip() or "確定"
        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        lines = coords if gtype == "MultiLineString" else [coords] if gtype == "LineString" else []
        for ln in lines:
            cleaned = clean_linestring(ln, tol=0.00025, decimals=5)
            if cleaned:
                grouped_lines[norm_name].append((cleaned, obs))

    out_features = []
    for meta in FAULTS_META:
        name = meta["nameZh"]
        segs = grouped_lines.get(name, [])
        if not segs:
            raise ValueError(f"No vector geometry found for fault #{meta['faultNo']} {name}")

        multi_coords = [s[0] for s in segs]
        seg_obs = [s[1] for s in segs]

        min_lat, max_lat = 90.0, -90.0
        min_lng, max_lng = 180.0, -180.0
        longest_line = multi_coords[0]
        longest_km = -1.0
        trace_km = 0.0

        for ln in multi_coords:
            ln_km = 0.0
            for i, (lng, lat) in enumerate(ln):
                if lat < min_lat:
                    min_lat = lat
                if lat > max_lat:
                    max_lat = lat
                if lng < min_lng:
                    min_lng = lng
                if lng > max_lng:
                    max_lng = lng
                if i > 0:
                    d = haversine_km(ln[i - 1][1], ln[i - 1][0], lat, lng)
                    ln_km += d
                    trace_km += d
            if ln_km > longest_km:
                longest_km = ln_km
                longest_line = ln

        mid_pt = longest_line[len(longest_line) // 2]
        center = [round(mid_pt[1], 5), round(mid_pt[0], 5)]  # [lat, lng] for Leaflet
        bounds = [[round(min_lat, 5), round(min_lng, 5)], [round(max_lat, 5), round(max_lng, 5)]]

        props = dict(meta)
        props["center"] = center
        props["bounds"] = bounds
        props["traceKm"] = round(trace_km, 1)
        props["segmentObserve"] = seg_obs

        out_features.append({
            "type": "Feature",
            "properties": props,
            "geometry": {
                "type": "MultiLineString",
                "coordinates": multi_coords,
            },
        })

    return {
        "type": "FeatureCollection",
        "metadata": {
            "source": "經濟部地質調查及礦業管理中心 (GSMMA 地質雲) 暨 台灣地震模型 (TEM PSHA2020)",
            "policyNote": "2025年10月修訂：全台36條活動斷層統一稱呼為活動斷層，不再區分第一類與第二類",
            "count": len(out_features),
        },
        "features": out_features,
    }


def simplify_ring(ring, tol, decimals=4, min_span=0.0018):
    if not isinstance(ring, (list, tuple)) or len(ring) < 4:
        return None
    pts = []
    for c in ring:
        if not isinstance(c, (list, tuple)) or len(c) < 2:
            continue
        lng, lat = float(c[0]), float(c[1])
        if math.isfinite(lng) and math.isfinite(lat):
            pts.append((lng, lat))
    if len(pts) < 4:
        return None

    min_x = min(p[0] for p in pts)
    max_x = max(p[0] for p in pts)
    min_y = min(p[1] for p in pts)
    max_y = max(p[1] for p in pts)
    if (max_x - min_x) < min_span and (max_y - min_y) < min_span:
        return None

    # Open ring for DP simplification then close
    is_closed = abs(pts[0][0] - pts[-1][0]) < 1e-9 and abs(pts[0][1] - pts[-1][1]) < 1e-9
    open_pts = pts[:-1] if is_closed else pts
    if len(open_pts) < 3:
        return None

    # Split at furthest vertex from point 0 so DP preserves polygon extent evenly
    furthest_idx = max(
        range(1, len(open_pts)),
        key=lambda i: (open_pts[i][0] - open_pts[0][0]) ** 2 + (open_pts[i][1] - open_pts[0][1]) ** 2,
    )
    h1 = douglas_peucker(open_pts[: furthest_idx + 1], tol)
    h2 = douglas_peucker(open_pts[furthest_idx:] + [open_pts[0]], tol)
    merged = h1[:-1] + h2[:-1]

    rounded = []
    for p in merged:
        rx, ry = round(p[0], decimals), round(p[1], decimals)
        if not rounded or rx != rounded[-1][0] or ry != rounded[-1][1]:
            rounded.append([rx, ry])
    if len(rounded) < 3:
        return None
    if rounded[0] != rounded[-1]:
        rounded.append([rounded[0][0], rounded[0][1]])
    return rounded if len(rounded) >= 4 else None


def simplify_polygon(poly_coords, tol, decimals=4, is_offshore=False):
    if not isinstance(poly_coords, (list, tuple)) or not poly_coords:
        return None
    min_span = 0.0010 if is_offshore else 0.0020
    outer = simplify_ring(poly_coords[0], tol, decimals=decimals, min_span=min_span)
    if outer is None:
        return None
    rings = [outer]
    for hole in poly_coords[1:]:
        hr = simplify_ring(hole, tol, decimals=decimals, min_span=0.0030)
        if hr is not None:
            rings.append(hr)
    return rings


def build_geology_geojson(raw_stratum, tol=0.0014):
    out_features = []
    grp_counts = Counter()

    for feat in raw_stratum.get("features", []):
        props = feat.get("properties") or {}
        code = str(props.get("Code") or "").strip()
        abbrev = str(props.get("Abbrev") or "").strip()
        name = str(props.get("Name") or "").replace("\ue006", "頭").strip()
        note = props.get("Note")
        if note is None or not str(note).strip():
            note = "現代沖積礫石、砂、粉砂及黏土" if "沖積" in name else name
        else:
            note = str(note).strip()
        time_str = str(props.get("Time") or "時代不詳").strip()
        grp = classify_geology_group(code, abbrev)

        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []

        # Offshore islands detection (Penghu < 119.9E, Kinmen/Matsu < 119.99E, Green/Lanyu > 121.35E & < 22.8N)
        is_offshore = False
        try:
            first_pt = coords[0][0][0] if gtype == "Polygon" else coords[0][0][0][0]
            lng0, lat0 = float(first_pt[0]), float(first_pt[1])
            if lng0 < 120.0 or (lng0 > 121.4 and lat0 < 22.8):
                is_offshore = True
        except Exception:
            pass

        if gtype == "Polygon":
            sp = simplify_polygon(coords, tol, decimals=4, is_offshore=is_offshore)
            if not sp:
                continue
            out_geom = {"type": "Polygon", "coordinates": sp}
        elif gtype == "MultiPolygon":
            polys = []
            for p in coords:
                sp = simplify_polygon(p, tol, decimals=4, is_offshore=is_offshore)
                if sp:
                    polys.append(sp)
            if not polys:
                continue
            out_geom = (
                {"type": "Polygon", "coordinates": polys[0]}
                if len(polys) == 1
                else {"type": "MultiPolygon", "coordinates": polys}
            )
        else:
            continue

        grp_counts[grp] += 1
        out_features.append({
            "type": "Feature",
            "properties": {
                "code": code,
                "abbrev": abbrev,
                "name": name,
                "note": note,
                "time": time_str,
                "grp": grp,
            },
            "geometry": out_geom,
        })

    return {
        "type": "FeatureCollection",
        "metadata": {
            "source": "經濟部地質調查及礦業管理中心 (GSMMA) 1:250,000 臺灣地質圖",
            "scale": "1:250,000",
            "groups": dict(grp_counts),
            "count": len(out_features),
        },
        "features": out_features,
    }


def main():
    parser = argparse.ArgumentParser(description="Build TW faults and geology GeoJSON packs")
    parser.add_argument("--cache-dir", default="/tmp/tw_geo_cache", help="Cache folder for raw downloads")
    args = parser.parse_args()

    os.makedirs(DATA_DIR, exist_ok=True)
    af_cache = os.path.join(args.cache_dir, "active_fault_raw.json")
    st_cache = os.path.join(args.cache_dir, "stratum25_raw.json")

    print("Downloading / loading GSMMA ActiveFault GeoJSON...")
    raw_af = fetch_json_with_retry(ACTIVE_FAULT_URL, af_cache)
    faults_gj = build_faults_geojson(raw_af)
    faults_out = os.path.join(DATA_DIR, "tw-faults.geojson")
    with open(faults_out, "w", encoding="utf-8") as f:
        json.dump(faults_gj, f, ensure_ascii=False, separators=(",", ":"))
    f_size = os.path.getsize(faults_out)
    print(f"Wrote {faults_out}: {len(faults_gj['features'])} faults, {f_size:,} bytes ({f_size/1024:.1f} KB)")

    print("Downloading / loading GSMMA Stratum25 (1:250,000) GeoJSON...")
    raw_st = fetch_json_with_retry(STRATUM25_URL, st_cache)

    geo_out = os.path.join(DATA_DIR, "tw-geology.geojson")
    geo_gj = None
    g_size = 0
    for tol in (0.0014, 0.0016, 0.0018, 0.0021):
        geo_gj = build_geology_geojson(raw_st, tol=tol)
        payload = json.dumps(geo_gj, ensure_ascii=False, separators=(",", ":"))
        g_size = len(payload.encode("utf-8"))
        print(f"  tol={tol:.4f} -> {len(geo_gj['features'])} features, {g_size:,} bytes ({g_size/1024:.1f} KB)")
        if g_size <= 620 * 1024 or tol == 0.0021:
            with open(geo_out, "w", encoding="utf-8") as f:
                f.write(payload)
            break

    print(f"Wrote {geo_out}: {len(geo_gj['features'])} strata polygons, {g_size:,} bytes ({g_size/1024:.1f} KB)")
    print("Group distribution:", geo_gj["metadata"]["groups"])


if __name__ == "__main__":
    main()
