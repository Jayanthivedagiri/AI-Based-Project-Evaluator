from typing import Dict, Any, Optional

GLOSSARY: Dict[str, Dict[str, str]] = {
    "cnn": {
        "term": "CNN (Convolutional Neural Network)",
        "explanation": "A specialized deep learning neural network designed for spatial data such as images and video. It uses convolution layers with learnable filter kernels to automatically extract features like edges, textures, and object parts.",
        "category": "Deep Learning / Computer Vision",
        "evaluator_tip": "Ask about filter sizes (e.g., 3x3), pooling layers used, and whether they implemented Transfer Learning (like ResNet/VGG) or trained from scratch."
    },
    "tensorflow": {
        "term": "TensorFlow",
        "explanation": "An open-source end-to-end machine learning platform developed by Google for building and deploying high-performance mathematical computation graphs and deep neural networks.",
        "category": "Framework / ML Library",
        "evaluator_tip": "Verify if they used Keras high-level API or custom training loops, and what version of TensorFlow was utilized."
    },
    "overfitting": {
        "term": "Overfitting",
        "explanation": "A modeling error occurring when an algorithm learns the training data and noise too well, resulting in high training accuracy but poor generalization to unseen real-world test data.",
        "category": "Machine Learning Concept",
        "evaluator_tip": "Ask what regularization techniques were applied: Dropout layers, Data Augmentation, L1/L2 weight decay, or Early Stopping."
    },
    "transfer learning": {
        "term": "Transfer Learning",
        "explanation": "A machine learning method where a model developed for a first task (e.g., ImageNet classification) is reused as the starting point for a second specific task, reducing training time and required dataset volume.",
        "category": "Deep Learning",
        "evaluator_tip": "Ask which base model weights were used, how many top layers were fine-tuned, and what learning rate was selected."
    },
    "mqtt": {
        "term": "MQTT (Message Queuing Telemetry Transport)",
        "explanation": "A lightweight publish/subscribe network messaging protocol tailored for resource-constrained IoT devices and low-bandwidth, high-latency remote connections.",
        "category": "IoT / Networking",
        "evaluator_tip": "Ask about the Quality of Service (QoS) level chosen (QoS 0, 1, or 2) and how network disconnects or packet drops are handled."
    },
    "jwt": {
        "term": "JWT (JSON Web Token)",
        "explanation": "A compact, URL-safe means of representing claims to be transferred between two parties. It consists of Header, Payload, and Signature, used for stateless user authentication and authorization.",
        "category": "Web Security / Architecture",
        "evaluator_tip": "Check where the token is stored on the client (HttpOnly cookie vs localStorage) and how token expiry and invalidation/blacklisting are enforced."
    },
    "solidity": {
        "term": "Solidity",
        "explanation": "An object-oriented, high-level programming language for implementing smart contracts on EVM-compatible blockchain platforms like Ethereum and Polygon.",
        "category": "Blockchain",
        "evaluator_tip": "Ask about gas optimization, reentrancy guard security patterns, and how smart contract unit tests were executed."
    },
    "confusion matrix": {
        "term": "Confusion Matrix",
        "explanation": "A tabular layout that visualizes the performance of a supervised classification model by summarizing True Positives (TP), True Negatives (TN), False Positives (FP), and False Negatives (FN).",
        "category": "Evaluation Metrics",
        "evaluator_tip": "Ask if accuracy alone was used or if F1-Score, Precision, and Recall were evaluated, especially if class distribution is imbalanced."
    },
    "data augmentation": {
        "term": "Data Augmentation",
        "explanation": "A technique used to artificially increase the diversity of training samples without collecting new raw data, using operations like rotation, zooming, horizontal flips, and brightness adjustments.",
        "category": "Preprocessing",
        "evaluator_tip": "Ask if augmentation was applied only during training or also to the validation/testing sets."
    },
    "lstm": {
        "term": "LSTM (Long Short-Term Memory)",
        "explanation": "A recurrent neural network (RNN) architecture equipped with forget, input, and output gates to retain long-term chronological dependencies and mitigate the vanishing gradient problem in sequential data.",
        "category": "Deep Learning / Sequential Data",
        "evaluator_tip": "Ask how sequence length and time steps were defined and why LSTM was chosen over standard GRU or Transformer models."
    }
}

def explain_term(term: str, context: Optional[str] = "") -> Dict[str, Any]:
    cleaned = term.strip().lower()
    
    # Direct match or substring match
    for key, data in GLOSSARY.items():
        if key in cleaned or cleaned in key:
            return data
            
    # Generic fallback explanation
    return {
        "term": term,
        "explanation": f"'{term}' is an architectural component or technology mentioned in this student project. In technical evaluations, verify how this component was integrated with other modules and what specific libraries or protocols implement it.",
        "category": "Technical Component",
        "evaluator_tip": f"Ask the student to justify why they selected '{term}' over alternative industry standard tools."
    }
