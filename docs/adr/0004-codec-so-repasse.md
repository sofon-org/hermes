# Codecs só em repasse, sem transcoding

O Hermes aceita G.711u, G.711a, G.729 e GSM, mas só repassa: os dois lados precisam ter um codec em comum, senão a chamada recebe `488`. Transcoding custa CPU (G.729 em especial) e exige uma imagem do RTPengine compilada com bcg729 e ffmpeg; nenhum caso real exige isso hoje.
