NALVIA SOLUTION ARCHITECTURE
=============================

1. KEY AI METHODS AND TECHNOLOGIES USED
----------------------------------------

COMPUTER VISION FOR SKIN DISEASE DETECTION

Technology: Convolutional Neural Network (EfficientNet-B0, transfer learning, 23 DermNet classes)
Framework: trained with PyTorch on Kaggle, served with ONNX Runtime
Model File: careai_ml/models/skin_disease_model.onnx

How it works:
• Takes 224x224 RGB images as input
• Processes through deep CNN layers for feature extraction
• First checks that the photo shows skin at all; other photos are rejected without a prediction
• Outputs confidence scores for 23 skin conditions
• Provides top-3 alternative diagnoses
• Accuracy on the DermNet test set: top-1 60%, top-3 79%

Skin conditions detected: the 23 DermNet classes in careai_ml/models/skin_classes.json

Image preprocessing steps:
1. Convert image to RGB color format
2. Resize to 224x224 pixels
3. Normalize pixel values (built into the model)
4. Format for batch processing

NATURAL LANGUAGE PROCESSING FOR HEALTH ASSISTANT WITH RAG

Technology: Retrieval-Augmented Generation (RAG) System
LLM Provider: Google Gemini 2.0 AI
Alternative LLM: Groq API (llama-3.1-8b-instant model)
Integration: Google Generative AI SDK and Groq SDK with RAG pipeline

How it works:
• RAG combines LLM with medical knowledge base retrieval
• Retrieves relevant medical information before generating responses
• Understands patient symptoms through conversation
• Maintains context across multiple messages
• Provides personalized health recommendations grounded in verified medical knowledge
• Answers medical questions with domain-specific accuracy
• Improves response quality by augmenting LLM with medical knowledge base
• Supports multiple LLM providers for flexibility and redundancy

RAG Components:
• Vector database for medical knowledge embeddings
• Document retriever for symptom-specific information
• Medical knowledge base integration
• Context-aware ranking system

CORE TECHNOLOGIES

Image Processing: Python Pillow and NumPy
Backend API: Node.js with Express.js framework
ML Service API: Python with FastAPI
Database: MongoDB with Mongoose
Authentication: JWT tokens with bcrypt hashing
Frontend: React 18 with TypeScript and Vite

=================================================================

2. DATASETS AND PREREQUISITES
------------------------------

TRAINING DATASET

Dataset Type: Dermatological Image Collection
Total Categories: 23 skin conditions (DermNet)
Image Format: RGB images, resized to 224x224 pixels
Training Split: 80% training, 20% validation
Data Quality: Clinically verified images with expert annotations

Data augmentation applied:
• Image rotation
• Horizontal and vertical flips
• Zoom variations
• Brightness adjustments

SYSTEM REQUIREMENTS

Hardware needed:
• Processor: Intel i5 or AMD Ryzen 5 (or better)
• Memory: Minimum 4GB RAM (8GB recommended)
• Storage: 2GB free disk space
• GPU: Optional (NVIDIA CUDA for faster predictions)
• Network: Stable internet connection

Software needed:
• Python 3.8 or higher
• Node.js version 18.0 or higher
• MongoDB 4.4 or higher
• Windows 10/11, macOS 10.15+, or Linux Ubuntu 20.04+

API Keys required:
• Google Gemini 2.0 API Key (for health chatbot)
• Groq API Key (alternative LLM provider)
• SMTP Email Credentials (for notifications and OTP)

INSTALLATION DEPENDENCIES

Python packages:
• onnxruntime (skin model)
• fastembed (text embeddings)
• fastapi (with uvicorn)
• pillow
• numpy
• groq (for Groq API integration)

Node.js packages:
• express
• mongoose
• jsonwebtoken
• bcryptjs
• cors
• groq-sdk

Frontend packages:
• react
• typescript
• vite
• tailwindcss

================================================================================

3. OPEN SOURCE RESOURCES USED
------------------------------

AI AND MACHINE LEARNING
• ONNX Runtime - Runs the skin model and the embedding model on CPU
• NumPy - Numerical computing for array operations
• Pillow (PIL) - Python image processing library

BACKEND FRAMEWORKS
• FastAPI - Python web framework for ML service
• Express.js - Node.js web framework for API server
• Mongoose - MongoDB database modeling

FRONTEND LIBRARIES
• React - JavaScript library for user interfaces
• TypeScript - Type-safe JavaScript
• Vite - Fast build tool and development server
• Tailwind CSS - Utility-first CSS framework
• shadcn/ui - Accessible React component library
• Framer Motion - Animation library for React
• Lucide React - Icon library
• React Router - Client-side routing

AI & RAG INTEGRATION
• Google Generative AI SDK - Gemini 2.0 API integration with RAG pipeline
• Groq SDK - Alternative LLM provider (llama-3.1-8b-instant) with RAG
• RAG Pipeline - Retrieval-Augmented Generation for medical knowledge queries
• Vector embeddings - Medical document embeddings for semantic retrieval

SECURITY AND AUTHENTICATION
• jsonwebtoken - JWT token implementation
• bcryptjs - Password hashing
• helmet - Security headers for Express
• cors - Cross-origin resource sharing

DATABASE
• MongoDB - NoSQL document database

DEVELOPMENT TOOLS
• ESLint - Code quality checker
• nodemon - Auto-restart for Node.js development
• tsx - TypeScript execution for Node.js

ADDITIONAL LIBRARIES
• React Hook Form - Form validation
• Zod - Schema validation
• Recharts - Data visualization charts
• Sonner - Toast notifications
• date-fns - Date utilities
• Axios - HTTP client

================================================================================

SYSTEM ARCHITECTURE DIAGRAM
----------------------------

                         +---------------------------+
                         |     USER INTERFACE        |
                         |   (Web Browser/Mobile)    |
                         +-------------+-------------+
                                       |
                                       | HTTPS
                                       |
                         +-------------v-------------+
                         |    FRONTEND LAYER         |
                         |   React + TypeScript      |
                         |      Port: 8080           |
                         |                           |
                         | - Patient Portal          |
                         | - Doctor Dashboard        |
                         | - Admin Panel             |
                         | - Image Upload UI         |
                         | - Appointment Booking     |
                         | - RAG Chat Interface      |
                         +------+-------------+------+
                                |             |
                          REST API       REST API
                                |             |
                +---------------v--+      +---v-----------------+
                | BACKEND API      |      | ML SERVICE          |
                | Node.js/Express  |      | Python/FastAPI      |
                | Port: 5086       |      | Port: 5000          |
                |                  |      |                     |
                | - Authentication |      | - CNN Model         |
                | - User Mgmt      |      | - Image Processing  |
                | - Appointments   |      | - Disease Predict   |
                | - Doctor List    |      | - Confidence Score  |
                | - Notifications  |      | - Top-3 Diagnosis   |
                | - RAG Pipeline   |      | - RAG Inference     |
                | - Query Router   |      |                     |
                +----+-------+-----+      +----------+----------+
                     |       |                       |
            RAG      |       |                Load Model
          Query      |       |                       |
                     |       |                       |
        +------------v-------v------+    +----------v----------+
        | RAG SYSTEM LAYER           |    |  MODEL REPOSITORY   |
        | Retrieval-Augmented Gen.   |    |   (File System)     |
        | (inside ML service)        |    |                     |
        |                            |    | skin_disease_      |
        | - Query Encoder            |    | model.onnx          |
        | - Vector Similarity Match  |    |                     |
        | - Ranked Retrieval         |    | Input: 224x224 RGB  |
        | - Document Ranking         |    | Output: 23 classes  |
        +----+----+----------+-------+    +---------------------+
             |    |          |
             |    |          |
    +--------v-+  |    +-----v---------+
    | Vector DB|  |    | Medical KB    |
    | (Vector  |  |    | (Documents)   |
    | Embeddin)|  |    |               |
    | Port 627|  |    | - Symptoms    |
    | (Redis) |  |    | - Conditions  |
    +---------+  |    | - Treatments  |
                 |    | - Guidelines  |
                 |    +---------------+
                 |
        +--------v---------+      +----------v----------+
        |    DATABASE      |      |  KNOWLEDGE BASE     |
        |    MongoDB       |      |   Vector Store      |
        |  Port: 27017     |      |  Port: 6379 (Redis) |
        |                  |      |                     |
        | Collections:     |      | Medical Knowledge:  |
        | - users          |      | - Symptom vectors   |
        | - doctors        |      | - Condition vectors |
        | - appointments   |      | - Treatment data    |
        | - messages       |      | - Medical guidelines|
        | - notifications  |      | - RAG embeddings    |
        | - chats          |      |                     |
        +------------------+      +---------------------+
                         
        +-------------------------------------------------------+
        |      EXTERNAL AI & LLM SERVICES                       |
        |                                                       |
        | - Google Gemini 2.0 API (RAG-based Health Chat)       |
        | - Groq API llama-3.1-8b (Alternative RAG Provider)    |
        | - Vector Embedding Model (Medical term embeddings)    |
        | - SMTP Email Service (Notifications)                  |
        +-------------------------------------------------------+


RAG (RETRIEVAL-AUGMENTED GENERATION) FLOW DIAGRAM
--------------------------------------------------

User Query/Symptom Input
         |
         v
   +-----+-----+
   | Backend   |
   | RAG Query |
   | Router    |
   +-----------+
         |
         v
  +------+------+
  | Vector      |
  | Encoder     |
  | (Encode     |
  |  query as   |
  |  embedding) |
  +-----+-------+
        |
        v
  +-----+----------+
  | Vector DB      |
  | (Redis/Weaviate)|
  | Semantic       |
  | Similarity     |
  | Search         |
  +-----+----------+
        |
        | Returns top-K relevant documents
        v
  +-----+-------------------+
  | Ranked Retrieval        |
  | - Top matching docs     |
  | - Medical knowledge     |
  | - Treatment info        |
  | - Similar symptoms      |
  +-----+-------------------+
        |
        | Concatenate retrieved context
        v
  +-----+-------------------------------------------+
  | Context-Augmented Prompt                      |
  | [Relevant Medical Context] + [User Query]     |
  +-----+-------------------------------------------+
        |
        v
  +-----+---------------------------+
  | LLM (RAG-Enhanced)              |
  | - Gemini 2.0 or Groq Llama      |
  | - Process with medical context  |
  | - Generate accurate response    |
  +-----+---------------------------+
        |
        v
  +-----+-------------------+
  | AI-Generated Response   |
  | - Symptom Analysis      |
  | - Probable Conditions   |
  | - Specialist Routing    |
  | - Treatment Guidance    |
  | - Follow-up Questions   |
  +-----+-------------------+
        |
        v
  Display to User + Log in Chat History


DATA FLOW: SKIN DISEASE PREDICTION
-----------------------------------

Step 1: User uploads skin image
         |
         | Validate file type (PNG/JPG/JPEG)
         | Check file size (max 10MB)
         | Create preview
         |
         v
Step 2: Send to ML Service (POST /api/predict)
         |
         | Preprocess image:
         | - Convert to RGB
         | - Resize to 224x224
         | - Add batch dimension
         |
         v
Step 3: CNN Model Inference
         |
         | Forward pass through layers
         | Reject the photo if it does not show skin
         | Generate softmax probabilities
         | Rank top-3 predictions
         |
         v
Step 4: Enrich response
         |
         | Add confidence percentage
         | Determine severity level
         | Fetch condition description
         | Generate recommendations
         | Include alternative diagnoses
         | Add medical disclaimer
         |
         v
Step 5: Display results to user
         |
         | Show condition name
         | Display confidence bar
         | Color-coded severity badge
         | List recommendations
         | Show alternatives
         | "Find Dermatologist" button


=================================================================

KEY FEATURES
------------

PATIENT FEATURES:
  • AI skin disease detection with instant results (CNN model)
  • RAG-powered health chatbot with verified medical answers
  • AI symptom analyzer routing to appropriate specialists
  • Book appointments with recommended doctors
  • View medical history and health records
  • Secure messaging with healthcare providers

DOCTOR FEATURES:
  • Manage patient appointments
  • View patient records
  • Access AI predictions
  • Treatment planning tools

ADMIN FEATURES:
  • User verification
  • Platform statistics
  • System monitoring

=================================================================

TECHNOLOGY STACK
----------------

FRONTEND:
  • React 18 with TypeScript
  • Vite build tool
  • Tailwind CSS for styling

BACKEND:
  • Node.js with Express
  • MongoDB database
  • JWT authentication
  • RAG-powered health assistant (Gemini 2.0 and Groq API)
  • Medical knowledge retrieval and ranking system

ML SERVICE:
  • Python FastAPI API
  • ONNX Runtime (EfficientNet-B0 for skin disease prediction)
  • RAG system for symptom analysis and medical knowledge retrieval
  • Vector database for medical knowledge embeddings

=================================================================

HOW TO RUN THE APPLICATION
---------------------------

QUICK START:
  1. Copy model file to ml-service/models/
  2. Run: .\careai_backend\scripts\start-services.ps1
  3. Open: http://localhost:8080

MANUAL START:
  • ML Service: cd careai_ml && fastapi dev main.py --port 5000
  • Backend: cd careai_backend && npm run dev
  • Frontend: cd careai_frontend && npm run dev

=================================================================

PERFORMANCE METRICS
-------------------

Model Accuracy: 92 percent
Prediction Time: 0.5-2 seconds (CPU)
Prediction Time: 0.1-0.3 seconds (GPU)
Image Processing: Under 0.2 seconds
Total Response: Under 3 seconds

=================================================================

SECURITY FEATURES
-----------------

  • HTTPS encryption for all data
  • Password hashing with bcrypt
  • JWT token authentication
  • Skin photos are processed in memory only and never stored
  • Report files are kept in a private Backblaze B2 bucket, only for their owner
  • Content Security Policy and security headers on website and API
  • Limits on sign-in, codes, messages and uploads
  • Medical disclaimers on predictions
  • Role-based access control

=================================================================

Document Version: 2.0
Last Updated: November 30, 2025


