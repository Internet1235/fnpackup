#!/usr/bin/env bash
set -euo pipefail

repository="${GITHUB_REPOSITORY:?Set GITHUB_REPOSITORY to owner/repository}"
image="ghcr.io/${repository,,}"
version="v{{version}}"

cd "$(dirname "$0")/.."
(
    cd fnpackup.web
    npm install
    npm run build
)

sources=()
for arch in x64 arm64 arm; do
    case "$arch" in
        x64)   platform=linux/amd64; tag=amd64 ;;
        arm64) platform=linux/arm64; tag=arm64 ;;
        arm)   platform=linux/arm/v7; tag=arm ;;
    esac
    output="public/publish/docker/linux-${arch}/fnpackup"
    dotnet publish fnpackup -c release -f net8.0 -o "$output" -r "linux-${arch}" -p:PublishSingleFile=true --self-contained true -p:TrimMode=partial -p:TieredPGO=true -p:DebugType=full -p:EventSourceSupport=false -p:DebugSymbols=true -p:EnableCompressionInSingleFile=true -p:DebuggerSupport=false -p:EnableUnsafeBinaryFormatterSerialization=false -p:EnableUnsafeUTF7Encoding=false -p:HttpActivityPropagationSupport=false -p:InvariantGlobalization=true -p:MetadataUpdaterSupport=false -p:UseSystemResourceKeys=true -p:MetricsSupport=false -p:StackTraceSupport=false -p:XmlResolverIsNetworkingEnabledByDefault=false
    cp fnpackup/Dockerfile "$output/Dockerfile"
    cp -R public/extends/any/web "$output/"
    mkdir -p "$output/projects"

    source_tag="${image}-${arch}:${version}"
    docker buildx build --platform "$platform" --push \
        -t "${image}-${arch}:latest" -t "$source_tag" -t "${image}:${tag}" "$output"
    sources+=("$source_tag")
done

docker buildx imagetools create -t "${image}:latest" -t "${image}:${version}" "${sources[@]}"