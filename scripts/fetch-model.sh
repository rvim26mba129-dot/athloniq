#!/usr/bin/env bash
# Downloads the MediaPipe pose model into public/models (run where Google storage is reachable).
set -e
mkdir -p public/models
curl -fSL -o public/models/pose_landmarker_lite.task \
  https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task
