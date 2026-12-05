"""
CropMind AI Inference Service
Swin Transformer (swin_base_patch4_window7_224) plant disease classifier
Flask microservice – called by the Node.js backend via HTTP
"""

import os, io, json, time, traceback
import torch
import torch.nn as nn
import torchvision.transforms as transforms
from PIL import Image
from flask import Flask, request, jsonify
from flask_cors import CORS

# ─── Disease info knowledge base ───────────────────────────────────────────────
DISEASE_INFO = {
    "Apple___Apple_scab": {
        "display": "Apple Scab",
        "crop": "Apple",
        "symptoms": "Olive-green to dark-brown lesions on leaves and fruit. Velvety, scab-like spots that may merge.",
        "causes": "Fungus Venturia inaequalis, thrives in cool wet springs (10–24 °C, high humidity).",
        "prevention": "Plant resistant varieties. Remove fallen leaves. Apply protective fungicide before infection.",
        "treatment": "Apply Captan, Mancozeb or Myclobutanil. Start at green tip, repeat every 7–10 days.",
        "fertilizers": "Apply balanced NPK (10-10-10). Boron at 0.3 g/L foliar spray aids fruit set.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot": {
        "display": "Gray Leaf Spot (Maize)",
        "crop": "Maize",
        "symptoms": "Rectangular tan-grey lesions bounded by leaf veins. Lesions run parallel to veins.",
        "causes": "Fungus Cercospora zeae-maydis. Warm, humid weather with heavy dew.",
        "prevention": "Use resistant hybrids. Rotate crops. Avoid overhead irrigation.",
        "treatment": "Foliar fungicides: Azoxystrobin, Trifloxystrobin + Propiconazole. Apply at tasseling.",
        "fertilizers": "Adequate Nitrogen (120–150 kg/ha). Potassium at 60 kg/ha improves resistance.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Corn_(maize)___Common_rust_": {
        "display": "Common Rust (Maize)",
        "crop": "Maize",
        "symptoms": "Small circular to elongated cinnamon-brown pustules on both leaf surfaces.",
        "causes": "Fungus Puccinia sorghi. Spreads by wind-borne spores in cool humid conditions (16–25 °C).",
        "prevention": "Grow resistant varieties. Early planting. Remove volunteer corn.",
        "treatment": "Mancozeb 75 WP at 2 g/L or Propiconazole 25 EC at 1 ml/L. Repeat after 10 days.",
        "fertilizers": "Potassium at 90 kg/ha improves cell wall resistance. Avoid excess Nitrogen.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Grape___Black_rot": {
        "display": "Black Rot (Grape)",
        "crop": "Grape",
        "symptoms": "Small yellowish-green spots on leaves turning brown with black pycnidia. Mummified fruit.",
        "causes": "Fungus Guignardia bidwellii. Wet, warm spring conditions (21–26 °C).",
        "prevention": "Remove mummified fruit and infected canes. Ensure good air circulation.",
        "treatment": "Apply Mancozeb, Ziram or Myclobutanil at 7–10 day intervals from bud break.",
        "fertilizers": "Balanced Potassium (K₂O 100–120 kg/ha). Avoid excessive Nitrogen to limit succulent growth.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Potato___Early_blight": {
        "display": "Early Blight (Potato)",
        "crop": "Potato",
        "symptoms": "Dark brown angular lesions with concentric rings (target-board pattern). Lower leaves first.",
        "causes": "Fungus Alternaria solani. Favoured by warm (24–29 °C), alternating wet-dry conditions.",
        "prevention": "Use certified seed. Adequate plant spacing. Avoid overhead irrigation.",
        "treatment": "Chlorothalonil 75 WP (2 g/L), Mancozeb, or Azoxystrobin. Apply every 7 days.",
        "fertilizers": "Adequate Nitrogen prevents early senescence. Calcium Nitrate (2.5 g/L foliar) strengthens cell walls.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Potato___Late_blight": {
        "display": "Late Blight (Potato)",
        "crop": "Potato",
        "symptoms": "Water-soaked, greenish-black lesions. White mycelium on leaf underside. Rapid tissue collapse.",
        "causes": "Oomycete Phytophthora infestans. Cool (10–20 °C) wet conditions spread rapidly.",
        "prevention": "Plant resistant varieties. Hill up soil. Remove cull piles. Monitor with blight alerts.",
        "treatment": "Metalaxyl + Mancozeb, Cymoxanil + Mancozeb, or Fosetyl-Al. Apply preventively.",
        "fertilizers": "Potassium (100–120 kg/ha K₂O) strengthens epidermis. Avoid excess Nitrogen.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Tomato___Bacterial_spot": {
        "display": "Bacterial Spot (Tomato)",
        "crop": "Tomato",
        "symptoms": "Water-soaked dark-green spots that turn brown with yellow halos. Fruit lesions are raised.",
        "causes": "Xanthomonas vesicatoria (and related spp). Spread by rain splash, warm humid weather.",
        "prevention": "Use disease-free seed. Copper seed treatment. Avoid overhead irrigation. Crop rotation.",
        "treatment": "Copper-based bactericides (Copper hydroxide 77 WP). Fixed copper tank mixes with Mancozeb.",
        "fertilizers": "Calcium Nitrate foliar (2 g/L) strengthens cell walls. Balanced NPK 15-15-30.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Tomato___Early_blight": {
        "display": "Early Blight (Tomato)",
        "crop": "Tomato",
        "symptoms": "Concentric dark-brown necrotic rings (target-board). Chlorotic yellow halos. Lower leaves first.",
        "causes": "Alternaria solani. Favoured by warm (24–29 °C) humid conditions with leaf wetness.",
        "prevention": "Proper plant spacing. Drip irrigation. Remove infected lower leaves. Rotate crops.",
        "treatment": "Azoxystrobin + Difenoconazole (1 ml/L) curative. Mancozeb 75 WP (2.5 g/L) preventive.",
        "fertilizers": "Calcium Nitrate (2.5 g/L). Potassium Nitrate 13:00:45 (3 g/L). Zinc + Boron micronutrients.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Tomato___Late_blight": {
        "display": "Late Blight (Tomato)",
        "crop": "Tomato",
        "symptoms": "Greasy dark-green to black water-soaked lesions. White mould on underside in humid conditions.",
        "causes": "Phytophthora infestans. Spreads rapidly in cool (10–20 °C) wet weather.",
        "prevention": "Resistant varieties. Copper-based foliar protection. Avoid overhead watering.",
        "treatment": "Metalaxyl + Mancozeb (systemic+contact). Cymoxanil + Famoxadone. Act early.",
        "fertilizers": "Potassium Sulfate (120 kg/ha). Calcium sprays at fruiting. Avoid excess Nitrogen.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Tomato___Leaf_Mold": {
        "display": "Leaf Mold (Tomato)",
        "crop": "Tomato",
        "symptoms": "Yellow patches on upper leaf surface. Olive-green velvet mould on underside. Leaves curl.",
        "causes": "Passalora fulva (Cladosporium fulvum). Warm (21–24 °C), very high humidity (> 85%).",
        "prevention": "Ensure ventilation in greenhouses. Reduce canopy humidity. Use resistant varieties.",
        "treatment": "Chlorothalonil, Mancozeb or Copper fungicide. Prune infected leaves. Reduce humidity.",
        "fertilizers": "Balanced Calcium-Magnesium nutrition. Avoid excessive Nitrogen fertilization.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Tomato___Septoria_leaf_spot": {
        "display": "Septoria Leaf Spot (Tomato)",
        "crop": "Tomato",
        "symptoms": "Circular spots (2–4 mm) with dark margins, grey centres and black pycnidia. Lower leaves first.",
        "causes": "Septoria lycopersici. Warm (20–25 °C), wet, humid conditions after fruit set.",
        "prevention": "Avoid overhead irrigation. Remove infected leaves. Stake for air circulation.",
        "treatment": "Chlorothalonil, Mancozeb or Copper at first sign. Repeat every 7–10 days.",
        "fertilizers": "NPK 15-15-30 at fruiting. Calcium Nitrate foliar spray. Micronutrient supplement (Zinc).",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus": {
        "display": "Yellow Leaf Curl Virus (Tomato)",
        "crop": "Tomato",
        "symptoms": "Upward leaf curling, yellowing, stunted growth, reduced flower set. Thickened leathery leaves.",
        "causes": "Tomato Yellow Leaf Curl Virus (TYLCV) transmitted by silverleaf whitefly (Bemisia tabaci).",
        "prevention": "Use resistant varieties. Control whitefly with sticky traps, reflective mulch and neem.",
        "treatment": "No cure. Remove infected plants. Apply Imidacloprid or Thiamethoxam for whitefly control.",
        "fertilizers": "Micronutrient foliar spray (Zinc + Boron) to support weakened plants. Avoid excess Nitrogen.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    },
    "Tomato___Tomato_mosaic_virus": {
        "display": "Mosaic Virus (Tomato)",
        "crop": "Tomato",
        "symptoms": "Light and dark green mottling (mosaic) on leaves. Fern-leaf distortion. Stunted fruit.",
        "causes": "Tomato Mosaic Virus (ToMV) or Tobacco Mosaic Virus (TMV). Spreads via contact and tools.",
        "prevention": "Use resistant varieties. Sanitise tools. Wash hands before handling. Remove infected plants.",
        "treatment": "No chemical cure. Rogue out infected plants. Control aphid vectors with Neem Oil or Pyrethrins.",
        "fertilizers": "Micronutrient mix (Zinc, Manganese, Copper) to support immune response. Avoid excess Nitrogen.",
        "severity_rule": lambda conf: "Severe" if conf > 0.80 else ("Moderate" if conf > 0.55 else "Mild")
    }
}

# ─── Flask app ─────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)

MODEL_PATH = os.environ.get(
    "MODEL_PATH",
    "E:/highest_accuracy_plant_disease_model/highest_accuracy_plant_disease_model.pth",
)
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

model = None
classes = []
transform = None
model_load_error = None

def load_model():
    global model, classes, transform, model_load_error
    try:
        import timm
        checkpoint = torch.load(MODEL_PATH, map_location=DEVICE)
        classes = checkpoint["classes"]
        norm = checkpoint.get("normalization_parameters", {
            "mean": [0.485, 0.456, 0.406],
            "std":  [0.229, 0.224, 0.225]
        })

        # Build Swin Transformer model
        m = timm.create_model(
            "swin_base_patch4_window7_224",
            pretrained=False,
            num_classes=len(classes)
        )
        m.load_state_dict(checkpoint["model_state_dict"])
        m.eval()
        m.to(DEVICE)
        model = m

        transform = transforms.Compose([
            transforms.Resize((256, 256)),
            transforms.CenterCrop(224),
            transforms.ToTensor(),
            transforms.Normalize(mean=norm["mean"], std=norm["std"])
        ])
        print(f"[CropMind AI] Model loaded on {DEVICE} — {len(classes)} classes")
    except Exception as e:
        model_load_error = str(e)
        print(f"[CropMind AI] Model load FAILED: {e}")
        traceback.print_exc()

load_model()

# ─── Endpoints ─────────────────────────────────────────────────────────────────

@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok" if model is not None else "model_unavailable",
        "device": str(DEVICE),
        "num_classes": len(classes),
        "model_error": model_load_error
    })

@app.route("/classes", methods=["GET"])
def get_classes():
    return jsonify({"classes": classes, "count": len(classes)})

@app.route("/predict", methods=["POST"])
def predict():
    start = time.time()

    if model is None:
        return jsonify({
            "success": False,
            "error": f"Model not loaded: {model_load_error}"
        }), 503

    if "image" not in request.files:
        return jsonify({"success": False, "error": "No image file provided"}), 400

    file = request.files["image"]
    if file.filename == "":
        return jsonify({"success": False, "error": "Empty filename"}), 400

    allowed = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed:
        return jsonify({"success": False, "error": f"Unsupported format: {ext}. Use JPG/PNG."}), 400

    try:
        img_bytes = file.read()
        if len(img_bytes) > 15 * 1024 * 1024:
            return jsonify({"success": False, "error": "Image too large (max 15 MB)"}), 400

        img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
        tensor = transform(img).unsqueeze(0).to(DEVICE)

        with torch.no_grad():
            logits = model(tensor)
            probs = torch.softmax(logits, dim=1)[0]

        top5_vals, top5_idx = torch.topk(probs, min(5, len(classes)))
        top5 = [
            {
                "class": classes[i.item()],
                "confidence": round(v.item() * 100, 2)
            }
            for v, i in zip(top5_vals, top5_idx)
        ]

        predicted_class = top5[0]["class"]
        confidence = top5[0]["confidence"]
        info = DISEASE_INFO.get(predicted_class, {})
        severity = info.get("severity_rule", lambda c: "Unknown")(confidence / 100)

        elapsed = round((time.time() - start) * 1000, 1)
        low_confidence = confidence < 55.0
        supported_crops = ["Apple", "Corn (Maize)", "Grape", "Potato", "Tomato"]

        return jsonify({
            "success": True,
            "predicted_class": predicted_class,
            "display_name": info.get("display", predicted_class.replace("___", " → ").replace("_", " ")),
            "crop": info.get("crop", predicted_class.split("___")[0].replace("_", " ")),
            "confidence": confidence,
            "low_confidence": low_confidence,
            "warning": (
                f"Low confidence ({confidence}%). This model is trained only on 13 disease classes across "
                "5 crops (Apple, Corn, Grape, Potato, Tomato) and does not include Pepper or other "
                "unsupported crops. Visually similar leaf spots on unsupported crops may be "
                "misclassified as Tomato or Potato diseases."
            ) if low_confidence else None,
            "supported_crops": supported_crops,
            "severity": severity,
            "top5": top5,
            "disease_info": {
                "symptoms":    info.get("symptoms", ""),
                "causes":      info.get("causes", ""),
                "prevention":  info.get("prevention", ""),
                "treatment":   info.get("treatment", ""),
                "fertilizers": info.get("fertilizers", "")
            },
            "inference_ms": elapsed,
            "note": "Classification result from Swin Transformer (swin_base_patch4_window7_224). "
                    "YOLO bounding-box detection requires separate annotated training data."
        })

    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/metrics", methods=["GET"])
def metrics():
    """Returns model metadata and reported target accuracy from the checkpoint."""
    return jsonify({
        "success": True,
        "architecture": "Swin Transformer – swin_base_patch4_window7_224",
        "num_classes": len(classes),
        "classes": classes,
        "target_accuracy_pct": round(0.7522935779816514 * 100, 2),
        "normalization": {"mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225]},
        "note": (
            "target_accuracy reflects the checkpoint's stored target, not an independently "
            "measured test-set evaluation. Full per-class metrics require running evaluation "
            "on a held-out test split."
        ),
        "yolo_status": (
            "YOLO bounding-box detection is NOT available because the dataset does not include "
            "bounding-box annotations. Only image-level classification labels are present. "
            "To enable YOLO: annotate images with LabelImg/Roboflow in YOLO format and retrain."
        ),
        "device": str(DEVICE)
    })


if __name__ == "__main__":
    port = int(os.environ.get("AI_PORT", 5001))
    print(f"[CropMind AI] Starting on http://127.0.0.1:{port}")
    app.run(host="127.0.0.1", port=port, debug=False)
